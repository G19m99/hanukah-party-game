import { components, internal } from "./_generated/api";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";

const auth = setupConvexAuth({
  component: components.auth,
  // The default (1 minute) has every open window renew its token every 50 seconds. One renewal
  // running 10 seconds late lets the token expire, and the MC window then holds back every move
  // until it has signed in again. An hour (the most Convex allows) leaves plenty of slack.
  accessTokenTtlSeconds: 60 * 60,
});
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { signUpWithUsernamePassword, signInWithUsernamePassword } = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({ createUser: internal.users.createUser });
