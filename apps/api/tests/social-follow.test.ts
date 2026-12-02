import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { makeSocialApp } from "./helpers/social-app.js";

describe("follow system API", () => {
  let context: Awaited<ReturnType<typeof makeSocialApp>>;
  beforeEach(async () => { context = await makeSocialApp(); });
  afterEach(async () => context.close());

  it("creates a follow and exposes the viewer's follow state", async () => {
    const follow = await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(follow.statusCode, 201);
    assert.deepEqual(follow.json(), { following: true, created: true });
    const state = await context.app.inject({ method: "GET", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(state.json().isFollowing, true);
    assert.equal(state.json().followersCount, 1);
  });

  it("prevents duplicate follows and self-follow", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    const duplicate = await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    const self = await context.app.inject({ method: "POST", url: "/api/users/riley/follow", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(duplicate.statusCode, 200);
    assert.deepEqual(duplicate.json(), { following: true, created: false });
    assert.equal(self.statusCode, 400);
    assert.equal(context.store.follows.size, 1);
  });

  it("unfollows idempotently", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    const unfollow = await context.app.inject({ method: "DELETE", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(unfollow.statusCode, 204);
    assert.equal(context.store.follows.size, 0);
  });

  it("requires authentication and paginates follower/following lists", async () => {
    const unauth = await context.app.inject({ method: "POST", url: "/api/users/jules/follow" });
    assert.equal(unauth.statusCode, 401);
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    await context.app.inject({ method: "POST", url: "/api/users/morgan/follow", headers: { cookie: context.cookies.get("riley") } });
    const first = await context.app.inject({ method: "GET", url: "/api/users/riley/following?limit=1", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().items.length, 1);
    assert.ok(first.json().nextCursor);
    const second = await context.app.inject({ method: "GET", url: `/api/users/riley/following?limit=1&cursor=${encodeURIComponent(first.json().nextCursor)}`, headers: { cookie: context.cookies.get("riley") } });
    assert.equal(second.json().items.length, 1);
    assert.notEqual(first.json().items[0].id, second.json().items[0].id);
    const followers = await context.app.inject({ method: "GET", url: "/api/users/jules/followers", headers: { cookie: context.cookies.get("jules") } });
    assert.equal(followers.json().items[0].username, "riley");
  });
});
