import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row: the MC's account (see users.ts). Sign-in details live in the auth components.
  users: defineTable({}),
  games: defineTable({
    title: v.string(),
    teamNames: v.array(v.string()),
    pointsPerMatch: v.number(),
    boardPairs: v.number(),
    phase: v.union(v.literal("setup"), v.literal("playing"), v.literal("finished")),
    cards: v.array(v.object({ photoId: v.id("photos"), matched: v.boolean(), matchedBy: v.optional(v.number()) })),
    revealed: v.array(v.number()),
    scores: v.array(v.number()),
    currentTeam: v.number(),
    turn: v.union(v.literal("spin"), v.literal("pick"), v.literal("result")),
    lastOutcome: v.optional(v.union(v.literal("match"), v.literal("miss"))),
    // Which party moment plays for the latest result (see CELEBRATIONS in logic.ts).
    celebration: v.optional(v.string()),
    currentPlayerId: v.optional(v.id("players")),
    spinSeq: v.number(),
    resultSeq: v.optional(v.number()),
    usedPlayerIds: v.array(v.array(v.id("players"))),
  }),
  players: defineTable({ name: v.string(), team: v.number() }),
  photos: defineTable({ storageId: v.id("_storage"), hash: v.optional(v.string()) }).index("by_hash", ["hash"]),
});
