// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { newTest, signUpMc } from "./test.setup";
import { CELEBRATIONS } from "./logic";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** Signed in as the MC: two players per team, three photos, game started, Team 0's player already spun. */
async function startedGame() {
  const backend = newTest();
  const t = await signUpMc(backend);
  for (const [name, team] of [["Ruthie", 0], ["Moshe", 0], ["Dina", 1], ["Shmuli", 1]] as const) {
    await t.mutation(api.game.addPlayer, { name, team });
  }
  await backend.run(async (ctx) => {
    for (let i = 0; i < 3; i++) {
      const storageId = await ctx.storage.store(new Blob([`photo ${i}`]));
      await ctx.db.insert("photos", { storageId, hash: `h${i}` });
    }
  });
  await t.mutation(api.game.startGame, {});
  await t.mutation(api.game.spin, {});
  return t;
}

async function snapshot(t: Awaited<ReturnType<typeof startedGame>>) {
  const { game, players } = (await t.query(api.game.state, {}))!;
  const player = players.find((p) => p._id === game.currentPlayerId);
  return { game, playerTeam: player?.team };
}

/** Card numbers grouped into unmatched pairs. */
async function pairs(t: Awaited<ReturnType<typeof startedGame>>) {
  const { game } = (await t.query(api.game.state, {}))!;
  const byPhoto = new Map<string, number[]>();
  game.cards.forEach((c, i) => {
    if (!c.matched) byPhoto.set(c.photoId, [...(byPhoto.get(c.photoId) ?? []), i + 1]);
  });
  return [...byPhoto.values()];
}

async function advance(t: Awaited<ReturnType<typeof startedGame>>, ms: number) {
  vi.advanceTimersByTime(ms);
  await t.finishInProgressScheduledFunctions();
}

describe("after the second card, a celebration is picked for both screens", () => {
  test("a match gets a win celebration and a miss gets a gag", async () => {
    const t = await startedGame();
    const [a, b, c] = await pairs(t);
    await t.mutation(api.game.flip, { cardNumber: a[0] });
    await t.mutation(api.game.flip, { cardNumber: b[0] });
    const miss = (await snapshot(t)).game.celebration;
    expect(CELEBRATIONS.miss).toContain(miss);

    await t.mutation(api.game.next, {});
    await t.mutation(api.game.spin, {});
    await t.mutation(api.game.flip, { cardNumber: c[0] });
    await t.mutation(api.game.flip, { cardNumber: c[1] });
    expect(CELEBRATIONS.match).toContain((await snapshot(t)).game.celebration);
  });
});

describe("after the second card, the game moves on by itself", () => {
  test("a miss stays up 5s (3.5s of gag, then time to memorize), then passes to the other team, then spins for them", async () => {
    const t = await startedGame();
    const [a, b] = await pairs(t);
    await t.mutation(api.game.flip, { cardNumber: a[0] });
    await t.mutation(api.game.flip, { cardNumber: b[0] });
    const spinSeq = (await snapshot(t)).game.spinSeq;

    await advance(t, 4900);
    let s = await snapshot(t);
    expect(s.game.turn).toBe("result");
    expect(s.game.revealed).toHaveLength(2);

    await advance(t, 200);
    s = await snapshot(t);
    expect(s.game.turn).toBe("spin");
    expect(s.game.currentTeam).toBe(1);
    expect(s.game.revealed).toEqual([]);

    await advance(t, 1000);
    expect((await snapshot(t)).game.turn).toBe("spin");
    await advance(t, 200);
    s = await snapshot(t);
    expect(s.game.turn).toBe("pick");
    expect(s.game.spinSeq).toBe(spinSeq + 1);
    expect(s.playerTeam).toBe(1);
  });

  test("a match scores, then after 4.5s the same team spins again", async () => {
    const t = await startedGame();
    const [a] = await pairs(t);
    await t.mutation(api.game.flip, { cardNumber: a[0] });
    await t.mutation(api.game.flip, { cardNumber: a[1] });

    await advance(t, 4400);
    expect((await snapshot(t)).game.turn).toBe("result");
    await advance(t, 200);
    let s = await snapshot(t);
    expect(s.game.currentTeam).toBe(0);
    expect(s.game.turn).toBe("spin");
    expect(s.game.scores).toEqual([1, 0]);

    await advance(t, 1300);
    s = await snapshot(t);
    expect(s.game.turn).toBe("pick");
    expect(s.playerTeam).toBe(0);
  });

  test("Undo during the wait cancels the automatic move", async () => {
    const t = await startedGame();
    const [a, b] = await pairs(t);
    await t.mutation(api.game.flip, { cardNumber: a[0] });
    await t.mutation(api.game.flip, { cardNumber: b[0] });
    await t.mutation(api.game.undoFlip, {});

    await advance(t, 6000);
    const s = await snapshot(t);
    expect(s.game.turn).toBe("pick");
    expect(s.game.currentTeam).toBe(0);
    expect(s.game.revealed).toEqual([a[0] - 1]);
  });

  test("pressing Next early moves on once, spins, and the timer doesn't move it again", async () => {
    const t = await startedGame();
    const [a, b] = await pairs(t);
    await t.mutation(api.game.flip, { cardNumber: a[0] });
    await t.mutation(api.game.flip, { cardNumber: b[0] });
    await t.mutation(api.game.next, {});
    expect((await snapshot(t)).game.currentTeam).toBe(1);

    await advance(t, 1100);
    expect((await snapshot(t)).game.turn).toBe("spin");
    await advance(t, 200);
    let s = await snapshot(t);
    expect(s.game.turn).toBe("pick");
    expect(s.playerTeam).toBe(1);
    const spinSeq = s.game.spinSeq;

    await advance(t, 5000);
    s = await snapshot(t);
    expect(s.game.currentTeam).toBe(1);
    expect(s.game.turn).toBe("pick");
    expect(s.game.spinSeq).toBe(spinSeq);
  });

  test("the last pair ends the game with no automatic spin", async () => {
    const t = await startedGame();
    for (const [x, y] of await pairs(t)) {
      await t.mutation(api.game.flip, { cardNumber: x });
      await t.mutation(api.game.flip, { cardNumber: y });
      await advance(t, 3600);
      await advance(t, 1300);
    }
    const s = await snapshot(t);
    expect(s.game.phase).toBe("finished");
    expect(s.game.turn).toBe("result");
  });
});
