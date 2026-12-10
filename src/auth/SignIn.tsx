import { useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useSignInWithUsernamePassword, useSignUpWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import { api } from "../../convex/_generated/api";
import Menorah from "../display/Menorah";
import "../admin/admin.css";
import "./signIn.css";

type AuthError = { error: string; minimumLength?: number; maximumLength?: number; retryAfterMs?: number; cause?: unknown };

function describe(e: AuthError): string {
  switch (e.error) {
    case "USERNAME_TAKEN":
      return "That username is taken.";
    case "USERNAME_TOO_SHORT":
      return `The username needs at least ${e.minimumLength} characters.`;
    case "USERNAME_TOO_LONG":
      return `The username can have at most ${e.maximumLength} characters.`;
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "Remove the spaces at the start or end of the username.";
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "The username has characters that aren't allowed. Use letters and numbers.";
    case "PASSWORD_TOO_SHORT":
      return `The password needs at least ${e.minimumLength} characters.`;
    case "PASSWORD_TOO_LONG":
      return `The password can have at most ${e.maximumLength} characters.`;
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Remove the spaces at the start or end of the password.";
    case "PASSWORD_TOO_COMMON":
      return "That password is one of the most common ones. Pick another.";
    case "USER_NOT_FOUND":
    case "INVALID_CREDENTIALS":
      return "Wrong username or password.";
    case "RATE_LIMITED":
      return `Too many tries. Wait ${Math.ceil((e.retryAfterMs ?? 0) / 1000)} seconds and try again.`;
    default:
      if (e.cause instanceof ConvexError && e.cause.data === "SIGNUP_CLOSED") {
        return "The MC account already exists. Sign in with it.";
      }
      console.error("Sign-in failed:", e.cause ?? e);
      return "Couldn't reach the game server. Check the connection and try again.";
  }
}

export default function SignIn() {
  const accountExists = useQuery(api.users.mcAccountExists);
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (accountExists === undefined) return <div className="admin-loading">Connecting…</div>;

  const creating = !accountExists;
  const pending = signingIn || signingUp;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const result = creating ? await signUp({ username, password }) : await signIn({ username, password });
    if (result.status !== "complete") setError(describe(result.userError as AuthError));
  }

  return (
    <main className="sign-in">
      <Menorah lit={creating ? 1 : 8} className="sign-in-menorah" />
      <form onSubmit={submit} className="sign-in-card">
        <h1>{creating ? "Create the MC account" : "MC sign in"}</h1>
        <p className="muted">
          {creating
            ? "This is the only account for the game. Once it exists, nobody else can sign up."
            : "Sign in to set up and run Chanukah Photo Match."}
        </p>
        <label htmlFor="username">
          Username
          <input
            id="username"
            name="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
            required
            disabled={pending}
          />
        </label>
        <label htmlFor="password">
          Password
          <input
            id="password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={creating ? DEFAULT_MIN_PASSWORD_LENGTH : undefined}
            required
            disabled={pending}
          />
          {creating && <span className="hint">At least {DEFAULT_MIN_PASSWORD_LENGTH} characters.</span>}
        </label>
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        <button type="submit" className="primary big" disabled={pending}>
          {pending ? (creating ? "Creating account…" : "Signing in…") : creating ? "Create account" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
