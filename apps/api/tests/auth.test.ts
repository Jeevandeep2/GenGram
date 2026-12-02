import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, it } from "node:test";
import { buildAuthApp } from "../src/auth/routes.js";
import { hashPassword } from "../src/auth/password.js";
import type { AuthStore, UserRecord } from "../src/auth/store.js";

class MemoryAuthStore implements AuthStore {
  users: UserRecord[] = [];
  sessions = new Map<string, { user: UserRecord; expiresAt: Date }>();

  async createUser(input: { username: string; email: string; passwordHash: string }): Promise<UserRecord> {
    assert.deepEqual(Object.keys(input).sort(), ["email", "passwordHash", "username"]);
    if (this.users.some((user) => user.username === input.username || user.email === input.email)) {
      throw Object.assign(new Error("unique"), { code: "P2002" });
    }
    const user = { id: randomUUID(), ...input, createdAt: new Date() };
    this.users.push(user);
    return user;
  }

  async findUserByLogin(login: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.username === login || user.email === login) ?? null;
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
}

describe("authentication API", () => {
  let store: MemoryAuthStore;
  let app: Awaited<ReturnType<typeof buildAuthApp>>;

  beforeEach(async () => {
    store = new MemoryAuthStore();
    app = await buildAuthApp({ store, rateLimitMax: 1000 });
  });

  afterEach(async () => app.close());

  async function register(username = "sunnyday", email = "sunny@example.com", password = "a-long-safe-password") {
    return app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { username, email, password },
    });
  }

  it("registers an account, hashes its password, and returns only safe user data", async () => {
    const response = await register();
    assert.equal(response.statusCode, 201);
    const body = response.json();
    assert.equal(body.user.username, "sunnyday");
    assert.equal(body.user.email, "sunny@example.com");
    assert.equal("password" in body.user, false);
    assert.equal("passwordHash" in body.user, false);
    assert.match(store.users[0]!.passwordHash, /^scrypt\$16384\$/);
    assert.notEqual(store.users[0]!.passwordHash, "a-long-safe-password");
    assert.equal(store.sessions.size, 1);
    const cookie = response.headers["set-cookie"] as string;
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\/api\/auth/i);
  });

  it("rejects duplicate username or email without exposing persistence details", async () => {
    await register();
    const duplicateName = await register("sunnyday", "other@example.com");
    const duplicateEmail = await register("another", "sunny@example.com");
    assert.equal(duplicateName.statusCode, 409);
    assert.equal(duplicateEmail.statusCode, 409);
    assert.equal(duplicateEmail.json().error.code, "ACCOUNT_EXISTS");
    assert.equal(JSON.stringify(duplicateEmail.json()).includes("P2002"), false);
  });

  it("returns field-level errors for invalid registration and does not create an account", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { username: "x", email: "bad", password: "short" },
    });
    assert.equal(response.statusCode, 400);
    assert.deepEqual(Object.keys(response.json().error.fields).sort(), ["email", "password", "username"]);
    assert.equal(store.users.length, 0);
  });

  it("logs in with the correct credentials and sets an HTTP-only session cookie", async () => {
    await register();
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { login: "SUNNYDAY", password: "a-long-safe-password" },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().user.username, "sunnyday");
    assert.match(response.headers["set-cookie"] as string, /HttpOnly/i);
  });

  it("rejects an invalid password with a generic credential error", async () => {
    await register();
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { login: "sunnyday", password: "wrong-password" },
    });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, "INVALID_CREDENTIALS");
  });

  it("returns the current account for a valid cookie without exposing password data", async () => {
    const login = await register();
    const cookie = (login.headers["set-cookie"] as string).split(";")[0];
    const response = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().user.username, "sunnyday");
    assert.equal("passwordHash" in response.json().user, false);
  });

  it("rejects an unauthenticated current-user request", async () => {
    const response = await app.inject({ method: "GET", url: "/api/auth/me" });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, "UNAUTHENTICATED");
  });

  it("logs out, clears the cookie, and invalidates the session", async () => {
    const login = await register();
    const cookie = (login.headers["set-cookie"] as string).split(";")[0];
    const logout = await app.inject({ method: "POST", url: "/api/auth/logout", headers: { cookie } });
    assert.equal(logout.statusCode, 204);
    assert.match(logout.headers["set-cookie"] as string, /gengram_session=;/);
    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    assert.equal(me.statusCode, 401);
    assert.equal(store.sessions.size, 0);
  });

  it("blocks a cross-origin state-changing request", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { origin: "https://untrusted.example" },
    });
    assert.equal(response.statusCode, 403);
  });

  it("verifies stored scrypt hashes without accepting malformed hashes", async () => {
    const encoded = await hashPassword("a-long-safe-password");
    const { verifyPassword } = await import("../src/auth/password.js");
    assert.equal(await verifyPassword("a-long-safe-password", encoded), true);
    assert.equal(await verifyPassword("another-password", encoded), false);
    assert.equal(await verifyPassword("a-long-safe-password", "plaintext"), false);
  });
});
