// @vitest-environment edge-runtime
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import * as gameModule from "./game";
import { MC, newTest, signUpMc, testPassword, type TestBackend } from "./test.setup";

describe("the MC account", () => {
  test("there is no account at first, and the first sign-up creates it", async () => {
    const t = newTest();
    expect(await t.query(api.users.mcAccountExists, {})).toBe(false);
    await signUpMc(t);
    expect(await t.query(api.users.mcAccountExists, {})).toBe(true);
  });

  test("once the MC account exists, nobody else can sign up", async () => {
    const t = newTest();
    await signUpMc(t);
    const stranger = { username: "stranger", password: testPassword() };
    await expect(t.mutation(api.auth.signUpWithUsernamePassword, stranger)).rejects.toThrow(/SIGNUP_CLOSED/);
    const attempt = await t.mutation(api.auth.signInWithUsernamePassword, stranger);
    expect(attempt.status).toBe("error");
  });

  test("the MC can sign back in", async () => {
    const t = newTest();
    await signUpMc(t);
    const again = await t.mutation(api.auth.signInWithUsernamePassword, MC);
    expect(again.status).toBe("complete");
  });

  // A 1-minute token (the library default) is renewed every 50 seconds by each open window.
  // A renewal that runs 10 seconds late, e.g. on shaky party Wi-Fi, lets it expire, and the
  // MC window then stops sending moves until it has signed in again.
  test("a sign-in token lasts an hour, so a slow renewal can't expire it mid-game", async () => {
    const t = newTest();
    const signUp = await t.mutation(api.auth.signUpWithUsernamePassword, MC);
    if (signUp.status !== "complete") throw new Error("sign-up failed");
    const payload = JSON.parse(atob(signUp.tokens.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    expect(payload.exp - payload.iat).toBe(60 * 60);
  });
});

describe("resetting the MC account (forgotten password)", () => {
  test("signs the MC out everywhere, reopens sign-up, and keeps the game", async () => {
    const t = newTest();
    const oldSession = await signUpMc(t);
    await oldSession.mutation(api.game.addPlayer, { name: "Ruthie", team: 0 });

    await t.mutation(internal.maintenance.resetMcAccount, {});

    expect(await oldSession.query(api.game.state, {})).toBeNull();
    expect(await t.query(api.users.mcAccountExists, {})).toBe(false);
    const fresh = await signUpMc(t);
    const state = await fresh.query(api.game.state, {});
    expect(state?.players.map((p) => p.name)).toEqual(["Ruthie"]);
  });
});

describe("the game is private to the MC", () => {
  test("signed out, the game state is hidden", async () => {
    const t = newTest();
    await signUpMc(t);
    expect(await t.query(api.game.state, {})).toBeNull();
  });

  test("signed in, the MC sees the game state", async () => {
    const t = newTest();
    const mc = await signUpMc(t);
    await mc.mutation(api.game.addPlayer, { name: "Ruthie", team: 0 });
    const state = await mc.query(api.game.state, {});
    expect(state?.players.map((p) => p.name)).toEqual(["Ruthie"]);
  });

  /** One signed-out call per public game function, with valid arguments so only the sign-in check can refuse it. */
  async function signedOutCalls(t: TestBackend): Promise<Record<string, () => Promise<unknown>>> {
    const { playerId, photoId, storageId } = await t.run(async (ctx) => {
      const storageId = await ctx.storage.store(new Blob(["photo"]));
      return {
        playerId: await ctx.db.insert("players", { name: "Ruthie", team: 0 }),
        photoId: await ctx.db.insert("photos", { storageId, hash: "h1" }),
        storageId: await ctx.storage.store(new Blob(["another photo"])),
      };
    });
    return {
      updateSettings: () => t.mutation(api.game.updateSettings, { title: "Hacked" }),
      addPlayer: () => t.mutation(api.game.addPlayer, { name: "Intruder", team: 1 }),
      removePlayer: () => t.mutation(api.game.removePlayer, { id: playerId }),
      setPlayerTeam: () => t.mutation(api.game.setPlayerTeam, { id: playerId, team: 1 }),
      generateUploadUrl: () => t.mutation(api.game.generateUploadUrl, {}),
      addPhoto: () => t.mutation(api.game.addPhoto, { storageId, hash: "h2" }),
      removePhoto: () => t.mutation(api.game.removePhoto, { id: photoId }),
      startGame: () => t.mutation(api.game.startGame, {}),
      backToSetup: () => t.mutation(api.game.backToSetup, {}),
      spin: () => t.mutation(api.game.spin, {}),
      flip: () => t.mutation(api.game.flip, { cardNumber: 1 }),
      undoFlip: () => t.mutation(api.game.undoFlip, {}),
      next: () => t.mutation(api.game.next, {}),
      setCurrentTeam: () => t.mutation(api.game.setCurrentTeam, { team: 1 }),
      adjustScore: () => t.mutation(api.game.adjustScore, { team: 0, delta: 5 }),
    };
  }

  test("signed out, every game action is refused and changes nothing", async () => {
    const t = newTest();
    await signUpMc(t);
    const calls = await signedOutCalls(t);
    for (const [name, call] of Object.entries(calls)) {
      await expect(call(), name).rejects.toThrow(/Sign in/);
    }
    const players = await t.run((ctx) => ctx.db.query("players").collect());
    expect(players.map((p) => [p.name, p.team])).toEqual([["Ruthie", 0]]);
    expect(await t.run((ctx) => ctx.db.query("games").collect())).toEqual([]);
  });

  test("the signed-out check above covers every public game function", async () => {
    const t = newTest();
    const publicNames = Object.entries(gameModule)
      .filter(([, fn]) => (fn as { isPublic?: boolean }).isPublic)
      .map(([name]) => name)
      .filter((name) => name !== "state");
    expect(Object.keys(await signedOutCalls(t)).sort()).toEqual(publicNames.sort());
  });
});
