import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, describe, it } from "node:test";
import { buildAuthApp } from "../src/auth/routes.js";
import type { GoogleOAuthClient, GoogleOAuthConfiguration } from "../src/auth/google-routes.js";
import type { GoogleAccountInput, GoogleAuthStore, OAuthLoginAttempt, UserRecord } from "../src/auth/store.js";

const config: GoogleOAuthConfiguration = {
  clientId: "local-client-id.apps.googleusercontent.com",
  clientSecret: "test-client-secret-only",
  redirectUri: "http://127.0.0.1:3001/api/auth/google/callback",
};

class MemoryGoogleStore implements GoogleAuthStore {
  users: UserRecord[] = [];
  sessions = new Map<string, { user: UserRecord; expiresAt: Date }>();
  attempts = new Map<string, OAuthLoginAttempt>();

  async createUser(input: { username: string; email: string; passwordHash: string }): Promise<UserRecord> {
    const user = { id: randomUUID(), ...input, createdAt: new Date() };
    this.users.push(user);
    return user;
  }

  async findUserByLogin(login: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.email === login || user.username === login) ?? null;
  }

  async createSession(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    const user = this.users.find((candidate) => candidate.id === input.userId);
    assert.ok(user);
    this.sessions.set(input.tokenHash, { user, expiresAt: input.expiresAt });
  }

  async findSession(tokenHash: string) {
    return this.sessions.get(tokenHash) ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async createOAuthLoginAttempt(attempt: OAuthLoginAttempt): Promise<void> {
    this.attempts.set(attempt.stateHash, attempt);
  }

  async consumeOAuthLoginAttempt(stateHash: string, now: Date): Promise<OAuthLoginAttempt | null> {
    const attempt = this.attempts.get(stateHash);
    if (!attempt || attempt.expiresAt <= now) return null;
    this.attempts.delete(stateHash);
    return attempt;
  }

  async findUserByGoogleSubject(subject: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.googleSubject === subject) ?? null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.email === email) ?? null;
  }

  async createGoogleAccount(input: GoogleAccountInput): Promise<UserRecord> {
    if (await this.findUserByEmail(input.email)) throw Object.assign(new Error("unique"), { code: "P2002" });
    const user: UserRecord = {
      id: randomUUID(),
      username: input.username,
      email: input.email,
      passwordHash: null,
      googleSubject: input.googleSubject,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }
}

function googleClient(claims: Record<string, unknown>, onAuthUrl?: (options: unknown) => void): GoogleOAuthClient {
  const mock = {
    generateCodeVerifierAsync: async () => ({ codeVerifier: "v".repeat(48), codeChallenge: "challenge-value" }),
    generateAuthUrl: (options: unknown) => {
      onAuthUrl?.(options);
      return "https://accounts.google.com/o/oauth2/v2/auth?test=1";
    },
    getToken: async (options: { code: string; codeVerifier?: string }) => {
      assert.equal(options.code, "one-time-google-code");
      assert.equal(options.codeVerifier, "v".repeat(48));
      return { tokens: { id_token: "validated-by-mock" } };
    },
    verifyIdToken: async (options: { idToken: string; audience?: string | string[] }) => {
      assert.equal(options.idToken, "validated-by-mock");
      assert.equal(options.audience, config.clientId);
      return { getPayload: () => claims };
    },
  };
  return mock as unknown as GoogleOAuthClient;
}

describe("Google authentication", () => {
  const apps: Array<Awaited<ReturnType<typeof buildAuthApp>>> = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it("keeps Google sign-in off until a complete server configuration and store exist", async () => {
    const app = await buildAuthApp({ store: new MemoryGoogleStore(), googleConfig: null, webOrigin: "http://127.0.0.1:5173" });
    apps.push(app);
    const providers = await app.inject({ method: "GET", url: "/api/auth/providers" });
    assert.deepEqual(providers.json(), { google: false });
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    assert.equal(start.statusCode, 302);
    assert.equal(new URL(start.headers.location as string).searchParams.get("auth_error"), "google_not_configured");
  });

  it("starts a state-bound PKCE authorization flow and creates a server session after verified callback", async () => {
    const store = new MemoryGoogleStore();
    const claims = {
      sub: "google-subject-123",
      email: "sam@example.com",
      email_verified: true,
      name: "Sam User",
      nonce: "",
    };
    let authOptions: Record<string, unknown> | null = null;
    const app = await buildAuthApp({
      store,
      googleStore: store,
      googleConfig: config,
      webOrigin: "http://127.0.0.1:5173",
      rateLimitMax: 1000,
      googleClientFactory: (provided) => {
        assert.equal(provided.clientId, config.clientId);
        return googleClient(claims, (options) => { authOptions = options as Record<string, unknown>; });
      },
    });
    apps.push(app);

    const providers = await app.inject({ method: "GET", url: "/api/auth/providers" });
    assert.deepEqual(providers.json(), { google: true });
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    assert.equal(start.statusCode, 302);
    assert.equal(start.headers.location, "https://accounts.google.com/o/oauth2/v2/auth?test=1");
    assert.ok(authOptions);
    assert.equal(authOptions.code_challenge_method, "S256");
    assert.equal(authOptions.code_challenge, "challenge-value");
    assert.deepEqual(authOptions.scope, ["openid", "email", "profile"]);

    const state = authOptions.state as string;
    const oauthAttempt = [...store.attempts.values()][0];
    assert.ok(oauthAttempt);
    claims.nonce = oauthAttempt.nonce;
    const stateCookieHeader = start.headers["set-cookie"] as string;
    const stateCookie = stateCookieHeader.split(";")[0];
    assert.match(stateCookieHeader, /HttpOnly/i);
    assert.match(stateCookieHeader, /SameSite=Lax/i);

    const callback = await app.inject({
      method: "GET",
      url: `/api/auth/google/callback?code=one-time-google-code&state=${encodeURIComponent(state)}`,
      headers: { cookie: stateCookie },
    });
    assert.equal(callback.statusCode, 302);
    assert.equal(callback.headers.location, "http://127.0.0.1:5173/");
    assert.equal(store.users.length, 1);
    assert.equal(store.users[0]?.email, "sam@example.com");
    assert.equal(store.users[0]?.passwordHash, null);
    assert.equal(store.users[0]?.googleSubject, "google-subject-123");
    assert.equal(store.attempts.size, 0);
    const sessionCookies = callback.headers["set-cookie"] as string | string[];
    assert.match(Array.isArray(sessionCookies) ? sessionCookies.join(" ") : sessionCookies, /gengram_session=/);

    const sessionCookie = (Array.isArray(sessionCookies) ? sessionCookies : [sessionCookies])
      .find((value) => value.startsWith("gengram_session="))?.split(";")[0];
    assert.ok(sessionCookie);
    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: sessionCookie } });
    assert.equal(me.statusCode, 200);
    assert.deepEqual(Object.keys(me.json().user).sort(), ["createdAt", "email", "id", "username"]);
    const passwordLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { login: "sam@example.com", password: "not-a-google-password" },
    });
    assert.equal(passwordLogin.statusCode, 401);
  });

  it("rejects state mismatch without exchanging the authorization code", async () => {
    const store = new MemoryGoogleStore();
    let tokenExchangeCalls = 0;
    const mock = googleClient({ sub: "subject", email: "sam@example.com", email_verified: true, nonce: "nonce" });
    const client = {
      ...mock,
      getToken: async () => { tokenExchangeCalls += 1; return { tokens: { id_token: "unused" } }; },
    } as unknown as GoogleOAuthClient;
    const app = await buildAuthApp({
      store,
      googleStore: store,
      googleConfig: config,
      webOrigin: "http://127.0.0.1:5173",
      rateLimitMax: 1000,
      googleClientFactory: () => client,
    });
    apps.push(app);
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    const stateCookie = (start.headers["set-cookie"] as string).split(";")[0];
    const callback = await app.inject({
      method: "GET",
      url: "/api/auth/google/callback?code=one-time-google-code&state=attacker-state",
      headers: { cookie: stateCookie },
    });
    assert.equal(callback.statusCode, 302);
    assert.equal(new URL(callback.headers.location as string).searchParams.get("auth_error"), "google_failed");
    assert.equal(tokenExchangeCalls, 0);
    assert.equal(store.users.length, 0);
  });

  it("does not silently link a Google identity to an existing password account", async () => {
    const store = new MemoryGoogleStore();
    await store.createUser({ username: "existing", email: "sam@example.com", passwordHash: "hash" });
    const claims = { sub: "new-google-subject", email: "sam@example.com", email_verified: true, nonce: "" };
    let authOptions: Record<string, unknown> | null = null;
    const app = await buildAuthApp({
      store,
      googleStore: store,
      googleConfig: config,
      webOrigin: "http://127.0.0.1:5173",
      rateLimitMax: 1000,
      googleClientFactory: () => googleClient(claims, (options) => { authOptions = options as Record<string, unknown>; }),
    });
    apps.push(app);
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    const state = authOptions!.state as string;
    const attempt = [...store.attempts.values()][0]!;
    claims.nonce = attempt.nonce;
    const stateCookie = (start.headers["set-cookie"] as string).split(";")[0];
    const callback = await app.inject({
      method: "GET",
      url: `/api/auth/google/callback?code=one-time-google-code&state=${encodeURIComponent(state)}`,
      headers: { cookie: stateCookie },
    });
    assert.equal(new URL(callback.headers.location as string).searchParams.get("auth_error"), "google_email_exists");
    assert.equal(store.users.length, 1);
    assert.equal(store.sessions.size, 0);
  });

  it("rejects a Google identity without a verified email claim", async () => {
    const store = new MemoryGoogleStore();
    const claims = { sub: "unverified-subject", email: "sam@example.com", email_verified: false, nonce: "" };
    let authOptions: Record<string, unknown> | null = null;
    const app = await buildAuthApp({
      store,
      googleStore: store,
      googleConfig: config,
      webOrigin: "http://127.0.0.1:5173",
      rateLimitMax: 1000,
      googleClientFactory: () => googleClient(claims, (options) => { authOptions = options as Record<string, unknown>; }),
    });
    apps.push(app);
    const start = await app.inject({ method: "GET", url: "/api/auth/google" });
    const state = authOptions!.state as string;
    const attempt = [...store.attempts.values()][0]!;
    claims.nonce = attempt.nonce;
    const stateCookie = (start.headers["set-cookie"] as string).split(";")[0];
    const callback = await app.inject({
      method: "GET",
      url: `/api/auth/google/callback?code=one-time-google-code&state=${encodeURIComponent(state)}`,
      headers: { cookie: stateCookie },
    });
    assert.equal(new URL(callback.headers.location as string).searchParams.get("auth_error"), "google_failed");
    assert.equal(store.users.length, 0);
    assert.equal(store.sessions.size, 0);
  });
});
