import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, it } from "node:test";
import { buildAuthApp } from "../src/auth/routes.js";
import type { AuthStore, UserRecord } from "../src/auth/store.js";
import { registerProfileRoutes } from "../src/profile/routes.js";
import type { ProfileData, ProfilePatch, ProfileStore } from "../src/profile/store.js";

class MemoryProfileStore implements AuthStore, ProfileStore {
  users: UserRecord[] = [];
  profiles = new Map<string, ProfileData>();
  sessions = new Map<string, { user: UserRecord; expiresAt: Date }>();

  addAccount(username: string): UserRecord {
    const now = new Date();
    const user = { id: randomUUID(), username, email: `${username}@example.test`, passwordHash: "not-returned", createdAt: now };
    this.users.push(user);
    this.profiles.set(user.id, {
      username,
      displayName: username,
      bio: null,
      avatarUrl: null,
      website: null,
      location: null,
      createdAt: now,
      updatedAt: now,
    });
    return user;
  }

  async createUser(input: { username: string; email: string; passwordHash: string }): Promise<UserRecord> {
    if (this.users.some((user) => user.username === input.username || user.email === input.email)) {
      throw Object.assign(new Error("unique"), { code: "P2002" });
    }
    const user = this.addAccount(input.username);
    user.email = input.email;
    user.passwordHash = input.passwordHash;
    return user;
  }

  async findUserByLogin(login: string) {
    return this.users.find((user) => user.username === login || user.email === login) ?? null;
  }

  async createSession(input: { userId: string; tokenHash: string; expiresAt: Date }) {
    const user = this.users.find((candidate) => candidate.id === input.userId);
    assert.ok(user);
    this.sessions.set(input.tokenHash, { user, expiresAt: input.expiresAt });
  }

  async findSession(tokenHash: string) { return this.sessions.get(tokenHash) ?? null; }
  async deleteSession(tokenHash: string) { this.sessions.delete(tokenHash); }

  async findByUsername(username: string) {
    return [...this.profiles.values()].find((profile) => profile.username === username) ?? null;
  }

  async findByUserId(userId: string) { return this.profiles.get(userId) ?? null; }

  async updateForUser(userId: string, patch: ProfilePatch) {
    const profile = this.profiles.get(userId);
    if (!profile) return null;
    if (patch.username && this.users.some((user) => user.id !== userId && user.username === patch.username)) {
      throw Object.assign(new Error("unique"), { code: "P2002" });
    }
    const user = this.users.find((candidate) => candidate.id === userId);
    assert.ok(user);
    if (patch.username) user.username = patch.username;
    const updated = { ...profile, ...patch, username: user.username, updatedAt: new Date() };
    this.profiles.set(userId, updated);
    return updated;
  }
}

describe("profile API", () => {
  let store: MemoryProfileStore;
  let user: UserRecord;
  let app: Awaited<ReturnType<typeof buildAuthApp>>;
  const token = "profile-session-token";
  const cookie = `gengram_session=${token}`;

  beforeEach(async () => {
    store = new MemoryProfileStore();
    user = store.addAccount("casey");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await store.createSession({ userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60_000) });
    app = await buildAuthApp({ store, rateLimitMax: 1000 });
    registerProfileRoutes(app, store, store);
  });

  afterEach(async () => app.close());

  it("returns the authenticated user's profile", async () => {
    const response = await app.inject({ method: "GET", url: "/api/me/profile", headers: { cookie } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().profile.username, "casey");
    assert.equal(response.json().profile.displayName, "casey");
  });

  it("returns a public profile with only public profile fields", async () => {
    const response = await app.inject({ method: "GET", url: "/api/users/CASEY" });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().profile.username, "casey");
    for (const privateKey of ["id", "email", "password", "passwordHash", "tokenHash", "sessions"]) {
      assert.equal(privateKey in response.json().profile, false);
    }
  });

  it("updates profile fields and normalizes a changed username", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: { cookie },
      payload: {
        username: "  Casey_Rose ",
        displayName: "Casey Rose",
        bio: "Making a little space for good ideas.",
        website: "https://casey.example/about",
        location: "Portland",
        avatarUrl: "https://images.example/avatar.png",
      },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json().profile, {
      username: "casey_rose",
      displayName: "Casey Rose",
      bio: "Making a little space for good ideas.",
      website: "https://casey.example/about",
      location: "Portland",
      avatarUrl: "https://images.example/avatar.png",
      createdAt: response.json().profile.createdAt,
      updatedAt: response.json().profile.updatedAt,
    });
    assert.equal((await app.inject({ method: "GET", url: "/api/users/casey_rose" })).statusCode, 200);
  });

  it("blocks profile changes without an authenticated session", async () => {
    const response = await app.inject({ method: "PATCH", url: "/api/me/profile", payload: { bio: "intrusion" } });
    assert.equal(response.statusCode, 401);
  });

  it("rejects invalid and reserved usernames", async () => {
    for (const username of ["bad/name", "ab", "admin"]) {
      const response = await app.inject({ method: "PATCH", url: "/api/me/profile", headers: { cookie }, payload: { username } });
      assert.equal(response.statusCode, 400);
      assert.ok(response.json().error.fields.username);
    }
  });

  it("prevents duplicate usernames after case normalization", async () => {
    store.addAccount("another");
    const response = await app.inject({ method: "PATCH", url: "/api/me/profile", headers: { cookie }, payload: { username: "ANOTHER" } });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, "USERNAME_TAKEN");
  });

  it("rejects invalid display-name and bio lengths", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: { cookie },
      payload: { displayName: "  ", bio: "x".repeat(281) },
    });
    assert.equal(response.statusCode, 400);
    assert.ok(response.json().error.fields.displayName);
    assert.ok(response.json().error.fields.bio);
  });

  it("rejects unsafe website and avatar URLs", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: { cookie },
      payload: { website: "javascript:alert(1)", avatarUrl: "data:image/svg+xml,<svg/>" },
    });
    assert.equal(response.statusCode, 400);
    assert.ok(response.json().error.fields.website);
    assert.ok(response.json().error.fields.avatarUrl);
  });

  it("returns not found for a missing public user", async () => {
    const response = await app.inject({ method: "GET", url: "/api/users/no_such_person" });
    assert.equal(response.statusCode, 404);
    assert.equal(response.json().error.code, "PROFILE_NOT_FOUND");
  });

  it("does not allow clients to write account or server-managed fields", async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: { cookie },
      payload: { email: "change@example.test", id: randomUUID(), displayName: "Casey" },
    });
    assert.equal(response.statusCode, 400);
    assert.ok(response.json().error.fields.email);
    assert.ok(response.json().error.fields.id);
  });
});
