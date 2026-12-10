/// <reference types="vite/client" />
// Shared by the backend tests. The extra dot in the file name keeps Convex from deploying it.
import { convexTest } from "convex-test";
import authTest from "@convex-dev/auth/test";
import passwordTest from "@convex-dev/auth/components/password/test";
import usernameTest from "@convex-dev/auth/components/username/test";
import { api } from "./_generated/api";
import schema from "./schema";

declare const process: { env: Record<string, string | undefined> };

// A real deployment always sets this; sign-in tokens name it as their issuer.
// Same placeholder convex-test uses when signing tokens, so the two agree.
process.env.CONVEX_CLOUD_URL ??= "https://some-deployment.convex.cloud";

export const modules = import.meta.glob("./**/*.*s");

/** A fresh in-memory backend with the sign-in components installed. */
export function newTest() {
  const t = convexTest(schema, modules);
  authTest.registerCore(t);
  passwordTest.registerPassword(t);
  usernameTest.registerUsername(t);
  return t;
}

export type TestBackend = ReturnType<typeof newTest>;

/** A throwaway password, made up fresh on every run so none is ever written into the repo. */
export function testPassword() {
  return `test-${crypto.randomUUID()}`;
}

export const MC = { username: "mc-test", password: testPassword() };

/** Create the MC account and return a backend handle that calls as the signed-in MC. */
export async function signUpMc(t: TestBackend) {
  const result = await t.mutation(api.auth.signUpWithUsernamePassword, MC);
  if (result.status !== "complete") throw new Error(`MC sign-up failed: ${JSON.stringify(result)}`);
  return t.withIdentity(authTest.sessionIdentity(result.tokens));
}
