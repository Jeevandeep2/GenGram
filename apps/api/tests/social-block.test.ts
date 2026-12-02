import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { makeSocialApp } from "./helpers/social-app.js";

describe("blocking API", () => {
  let context: Awaited<ReturnType<typeof makeSocialApp>>;
  beforeEach(async () => { context = await makeSocialApp(); });
  afterEach(async () => context.close());

  it("blocks and unblocks a user without exposing the relationship publicly", async () => {
    const block = await context.app.inject({ method: "POST", url: "/api/users/jules/block", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(block.statusCode, 204);
    assert.equal(context.store.blocks.size, 1);
    const mine = await context.app.inject({ method: "GET", url: "/api/me/blocks", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(mine.json().users[0].username, "jules");
    assert.equal("blockers" in mine.json().users[0], false);
    const unblock = await context.app.inject({ method: "DELETE", url: "/api/users/jules/block", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(unblock.statusCode, 204);
    assert.equal(context.store.blocks.size, 0);
  });

  it("removes both follow directions and prevents re-following while blocked", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    await context.app.inject({ method: "POST", url: "/api/users/riley/follow", headers: { cookie: context.cookies.get("jules") } });
    await context.app.inject({ method: "POST", url: "/api/users/jules/block", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(context.store.follows.size, 0);
    const blockedFollow = await context.app.inject({ method: "POST", url: "/api/users/riley/follow", headers: { cookie: context.cookies.get("jules") } });
    assert.equal(blockedFollow.statusCode, 403);
    assert.equal(context.store.follows.size, 0);
  });

  it("prevents blocked accounts from reacting and prevents self-blocking", async () => {
    const post = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("jules") }, payload: { caption: "A public note" } });
    const postId = post.json().post.id;
    await context.app.inject({ method: "POST", url: "/api/users/riley/block", headers: { cookie: context.cookies.get("jules") } });
    const reaction = await context.app.inject({ method: "PUT", url: `/api/posts/${postId}/reaction`, headers: { cookie: context.cookies.get("riley") } });
    const self = await context.app.inject({ method: "POST", url: "/api/users/riley/block", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(reaction.statusCode, 404);
    assert.equal(self.statusCode, 400);
  });
});
