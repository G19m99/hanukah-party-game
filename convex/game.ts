import { v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { isMc, requireMc } from "./users";
import { applyFlip, buildDeck, canAutoAdvance, canAutoSpin, nextTeam, pickCelebration, pickPlayer, undoLastFlip } from "./logic";

// After the second card: how long both cards stay up before the game moves on by itself.
// The celebration takes the first 3.5s (CELEBRATION_MS in src/display/motion.ts); after a miss
// the photos then stay in clear view a little longer so everyone can memorize where they are.
const AUTO_NEXT_MS = { match: 4500, miss: 5000 } as const;
// After the turn passes: a beat to let the cards flip back before the wheel appears.
const AUTO_SPIN_MS = 1200;

type GameFields = Omit<Doc<"games">, "_id" | "_creationTime">;

const DEFAULTS: GameFields = {
  title: "Chanukah Photo Match",
  teamNames: ["Latkes", "Sufganiyot"],
  pointsPerMatch: 1,
  boardPairs: 12,
  phase: "setup",
  cards: [],
  revealed: [],
  scores: [0, 0],
  currentTeam: 0,
  turn: "spin",
  spinSeq: 0,
  resultSeq: 0,
  usedPlayerIds: [[], []],
};

async function findGame(ctx: QueryCtx) {
  return await ctx.db.query("games").first();
}

async function getOrCreateGame(ctx: MutationCtx): Promise<Doc<"games">> {
  const existing = await findGame(ctx);
  if (existing) return existing;
  const id = await ctx.db.insert("games", DEFAULTS);
  return (await ctx.db.get(id))!;
}

const team = v.union(v.literal(0), v.literal(1));

// ---------- Read ----------

export const state = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isMc(ctx))) return null;
    const game = (await findGame(ctx)) ?? { ...DEFAULTS, _id: null };
    const players = await ctx.db.query("players").collect();
    const photoDocs = await ctx.db.query("photos").collect();
    const photos = await Promise.all(
      photoDocs.map(async (p) => ({ _id: p._id, hash: p.hash, url: await ctx.storage.getUrl(p.storageId) })),
    );
    return { game, players, photos };
  },
});

// ---------- Setup ----------

export const updateSettings = mutation({
  args: {
    title: v.optional(v.string()),
    teamNames: v.optional(v.array(v.string())),
    pointsPerMatch: v.optional(v.number()),
    boardPairs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    const patch: Partial<GameFields> = {};
    if (args.title !== undefined) patch.title = args.title;
    if (args.teamNames !== undefined) {
      if (args.teamNames.length !== 2) throw new Error("Need exactly two team names");
      patch.teamNames = args.teamNames;
    }
    if (args.pointsPerMatch !== undefined) patch.pointsPerMatch = Math.max(0, Math.round(args.pointsPerMatch));
    if (args.boardPairs !== undefined) patch.boardPairs = Math.max(1, Math.round(args.boardPairs));
    await ctx.db.patch(game._id, patch);
  },
});

export const addPlayer = mutation({
  args: { name: v.string(), team },
  handler: async (ctx, { name, team }) => {
    await requireMc(ctx);
    const trimmed = name.trim();
    if (!trimmed) return;
    await ctx.db.insert("players", { name: trimmed, team });
  },
});

export const removePlayer = mutation({
  args: { id: v.id("players") },
  handler: async (ctx, { id }) => {
    await requireMc(ctx);
    await ctx.db.delete(id);
    const game = await findGame(ctx);
    if (game) {
      await ctx.db.patch(game._id, {
        usedPlayerIds: game.usedPlayerIds.map((ids) => ids.filter((p) => p !== id)),
        ...(game.currentPlayerId === id ? { currentPlayerId: undefined } : {}),
      });
    }
  },
});

export const setPlayerTeam = mutation({
  args: { id: v.id("players"), team },
  handler: async (ctx, { id, team }) => {
    await requireMc(ctx);
    await ctx.db.patch(id, { team });
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMc(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** `hash` is a fingerprint of the original file; the same picture uploaded twice is dropped. */
export const addPhoto = mutation({
  args: { storageId: v.id("_storage"), hash: v.string() },
  handler: async (ctx, { storageId, hash }): Promise<{ duplicate: boolean }> => {
    await requireMc(ctx);
    const existing = await ctx.db
      .query("photos")
      .withIndex("by_hash", (q) => q.eq("hash", hash))
      .first();
    if (existing) {
      await ctx.storage.delete(storageId);
      return { duplicate: true };
    }
    await ctx.db.insert("photos", { storageId, hash });
    return { duplicate: false };
  },
});

export const removePhoto = mutation({
  args: { id: v.id("photos") },
  handler: async (ctx, { id }) => {
    await requireMc(ctx);
    const game = await findGame(ctx);
    if (game && game.phase !== "setup" && game.cards.some((c) => c.photoId === id)) {
      throw new Error("That photo is on the board — go back to setup first");
    }
    const photo = await ctx.db.get(id);
    if (!photo) return;
    await ctx.storage.delete(photo.storageId);
    await ctx.db.delete(id);
  },
});

// ---------- Game flow ----------

/** Deal a fresh shuffled board, reset scores, Team 1 starts. Also used for "New board". */
export const startGame = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    const photos = await ctx.db.query("photos").collect();
    if (photos.length < 1) throw new Error("Upload at least 1 photo");
    await ctx.db.patch(game._id, {
      phase: "playing",
      cards: buildDeck(
        photos.map((p) => p._id),
        game.boardPairs,
        Math.random,
      ),
      revealed: [],
      scores: [0, 0],
      currentTeam: 0,
      turn: "spin",
      lastOutcome: undefined,
      currentPlayerId: undefined,
      usedPlayerIds: [[], []],
    });
  },
});

export const backToSetup = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    await ctx.db.patch(game._id, {
      phase: "setup",
      cards: [],
      revealed: [],
      turn: "spin",
      lastOutcome: undefined,
      currentPlayerId: undefined,
    });
  },
});

export const spin = mutation({
  args: {},
  handler: async (ctx): Promise<{ ok: boolean; error?: string }> => {
    await requireMc(ctx);
    return spinFor(ctx, await getOrCreateGame(ctx));
  },
});

/** Scheduled by advanceTurn; spins for the new team unless someone already spun or flipped. */
export const autoSpin = internalMutation({
  args: { spinSeq: v.number() },
  handler: async (ctx, { spinSeq }) => {
    const game = await findGame(ctx);
    if (game && canAutoSpin(game, spinSeq)) await spinFor(ctx, game);
  },
});

async function spinFor(ctx: MutationCtx, game: Doc<"games">): Promise<{ ok: boolean; error?: string }> {
  if (game.phase !== "playing") return { ok: false, error: "Game isn't running" };
  if (game.turn === "result") return { ok: false, error: "Press Next first" };
  if (game.revealed.length > 0) return { ok: false, error: "A card is already up — finish this turn" };
  const teamPlayers = (await ctx.db.query("players").collect())
    .filter((p) => p.team === game.currentTeam)
    .map((p) => p._id);
  const picked = pickPlayer<Id<"players">>(teamPlayers, game.usedPlayerIds[game.currentTeam] ?? [], Math.random);
  if (!picked) return { ok: false, error: `No players on ${game.teamNames[game.currentTeam]}` };
  const usedPlayerIds = [...game.usedPlayerIds];
  usedPlayerIds[game.currentTeam] = picked.used;
  await ctx.db.patch(game._id, {
    currentPlayerId: picked.playerId,
    usedPlayerIds,
    spinSeq: game.spinSeq + 1,
    turn: "pick",
  });
  return { ok: true };
}

export const flip = mutation({
  args: { cardNumber: v.number() },
  handler: async (ctx, { cardNumber }): Promise<{ ok: boolean; error?: string; outcome?: string }> => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    if (game.phase !== "playing") return { ok: false, error: "Game isn't running" };
    const r = applyFlip(game, cardNumber);
    if (!r.ok) return { ok: false, error: r.error };
    const { cards, revealed, scores } = r.state;
    const resultSeq = (game.resultSeq ?? 0) + (r.outcome === "first" ? 0 : 1);
    await ctx.db.patch(game._id, {
      cards,
      revealed,
      scores,
      resultSeq,
      turn: r.outcome === "first" ? "pick" : "result",
      lastOutcome: r.outcome === "first" ? undefined : r.outcome,
      ...(r.outcome === "first" ? {} : { celebration: pickCelebration(r.outcome, game.celebration, Math.random) }),
      ...(r.finished ? { phase: "finished" as const } : {}),
    });
    if (r.outcome !== "first" && !r.finished) {
      await ctx.scheduler.runAfter(AUTO_NEXT_MS[r.outcome], internal.game.autoAdvance, { resultSeq });
    }
    return { ok: true, outcome: r.outcome };
  },
});

/** Take back the last flip this turn (MC typed the wrong number). */
export const undoFlip = mutation({
  args: {},
  handler: async (ctx): Promise<{ ok: boolean; error?: string }> => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    if (game.phase === "setup") return { ok: false, error: "Game isn't running" };
    const r = undoLastFlip(game);
    if (!r.ok) return { ok: false, error: r.error };
    await ctx.db.patch(game._id, {
      cards: r.state.cards,
      revealed: r.state.revealed,
      scores: r.state.scores,
      phase: "playing",
      turn: "pick",
      lastOutcome: undefined,
    });
    return { ok: true };
  },
});

/** MC's Next button: skip the wait. */
export const next = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    if (game.turn !== "result") return;
    await advanceTurn(ctx, game);
  },
});

/** Scheduled by flip; moves on unless the MC already pressed Next or undid. */
export const autoAdvance = internalMutation({
  args: { resultSeq: v.number() },
  handler: async (ctx, { resultSeq }) => {
    const game = await findGame(ctx);
    if (game && canAutoAdvance(game, resultSeq)) await advanceTurn(ctx, game);
  },
});

/** Flip missed cards back, pass the turn (a match keeps it), then spin for whoever is up. */
async function advanceTurn(ctx: MutationCtx, game: Doc<"games">) {
  await ctx.db.patch(game._id, {
    revealed: [],
    currentTeam: nextTeam(game.currentTeam, game.lastOutcome),
    turn: "spin",
    lastOutcome: undefined,
    currentPlayerId: undefined,
  });
  await ctx.scheduler.runAfter(AUTO_SPIN_MS, internal.game.autoSpin, { spinSeq: game.spinSeq });
}

// ---------- MC overrides ----------

export const setCurrentTeam = mutation({
  args: { team },
  handler: async (ctx, { team }) => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    await ctx.db.patch(game._id, {
      currentTeam: team,
      revealed: [],
      turn: "spin",
      lastOutcome: undefined,
      currentPlayerId: undefined,
    });
  },
});

export const adjustScore = mutation({
  args: { team, delta: v.number() },
  handler: async (ctx, { team, delta }) => {
    await requireMc(ctx);
    const game = await getOrCreateGame(ctx);
    const scores = [...game.scores];
    scores[team] = (scores[team] ?? 0) + delta;
    await ctx.db.patch(game._id, { scores });
  },
});
