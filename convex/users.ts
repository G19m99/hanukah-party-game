import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internalMutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";

/**
 * The game has exactly one account: the MC's. The first sign-up creates it; after that,
 * sign-up is closed. Throwing here rolls back the whole sign-up, so nothing is left behind.
 */
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    if (await ctx.db.query("users").first()) throw new ConvexError("SIGNUP_CLOSED");
    return await ctx.db.insert("users", {});
  },
});

/** Lets the sign-in screen offer "Create the MC account" only when there isn't one yet. */
export const mcAccountExists = query({
  args: {},
  handler: async (ctx) => (await ctx.db.query("users").first()) !== null,
});

export async function isMc(ctx: QueryCtx | MutationCtx) {
  return (await getAuthUserId(ctx)) !== null;
}

export async function requireMc(ctx: QueryCtx | MutationCtx) {
  if (!(await isMc(ctx))) throw new ConvexError("Sign in first");
}
