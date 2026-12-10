import { internalMutation } from "./_generated/server";
import { components } from "./_generated/api";

/**
 * Wipe everything: game, players, photos (including stored files).
 * Internal only — run from a terminal: npx convex run maintenance:resetEverything
 */
export const resetEverything = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const p of await ctx.db.query("photos").collect()) {
      await ctx.storage.delete(p.storageId);
      await ctx.db.delete(p._id);
    }
    for (const p of await ctx.db.query("players").collect()) await ctx.db.delete(p._id);
    for (const g of await ctx.db.query("games").collect()) await ctx.db.delete(g._id);
  },
});

/**
 * Forgot the MC password? This deletes the MC account and signs it out everywhere, so the
 * sign-in screen offers "Create the MC account" again. Players and photos are kept.
 * Internal only — run from a terminal: npx convex run --prod maintenance:resetMcAccount
 */
export const resetMcAccount = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const user of await ctx.db.query("users").collect()) {
      const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId: user._id });
      await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map((s) => s.sessionId) });
      await ctx.runMutation(components.authUsername.public.deleteUsername, { userId: user._id });
      await ctx.db.delete(user._id);
    }
  },
});
