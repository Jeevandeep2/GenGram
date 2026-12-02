import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { makeSocialApp } from "./helpers/social-app.js";

describe("user search and notifications API", () => {
  let context: Awaited<ReturnType<typeof makeSocialApp>>;
  beforeEach(async () => { context = await makeSocialApp(); });
  afterEach(async () => context.close());

  it("searches usernames and display names case-insensitively with follow state", async () => {
    const riley = context.accounts.get("riley")!;
    await context.store.updateForUser(riley.id, { displayName: "Riley Moon" });
    await context.app.inject({ method: "POST", url: "/api/users/morgan/follow", headers: { cookie: context.cookies.get("riley") } });
    const byHandle = await context.app.inject({ method: "GET", url: "/api/search/users?q=JUL", headers: { cookie: context.cookies.get("riley") } });
    const byName = await context.app.inject({ method: "GET", url: "/api/search/users?q=moon", headers: { cookie: context.cookies.get("jules") } });
    assert.equal(byHandle.statusCode, 200);
    assert.equal(byHandle.json().items[0].username, "jules");
    assert.equal(byName.json().items[0].displayName, "Riley Moon");
    const followed = await context.app.inject({ method: "GET", url: "/api/search/users?q=morgan", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(followed.json().items[0].isFollowing, true);
  });

  it("paginates users and omits blocked accounts", async () => {
    await context.store.addUser("sarah");
    await context.store.addUser("marina");
    await context.store.addUser("mark");
    await context.app.inject({ method: "POST", url: "/api/users/sarah/block", headers: { cookie: context.cookies.get("riley") } });
    const first = await context.app.inject({ method: "GET", url: "/api/search/users?q=ar&limit=1", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().items.length, 1);
    assert.ok(first.json().nextCursor);
    assert.equal(first.json().items.some((item: { username: string }) => item.username === "sarah"), false);
    const next = await context.app.inject({ method: "GET", url: `/api/search/users?q=ar&limit=1&cursor=${encodeURIComponent(first.json().nextCursor)}`, headers: { cookie: context.cookies.get("riley") } });
    assert.notEqual(first.json().items[0].id, next.json().items[0]?.id);
    const invalid = await context.app.inject({ method: "GET", url: "/api/search/users?q=x", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(invalid.statusCode, 400);
  });

  it("creates follow, like, comment, and reply notifications and tracks unread/read state", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    const post = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("jules") }, payload: { caption: "A moment" } });
    const postId = post.json().post.id;
    await context.app.inject({ method: "PUT", url: `/api/posts/${postId}/reaction`, headers: { cookie: context.cookies.get("riley") } });
    const comment = await context.app.inject({ method: "POST", url: `/api/posts/${postId}/comments`, headers: { cookie: context.cookies.get("riley") }, payload: { body: "A thought" } });
    await context.app.inject({ method: "POST", url: `/api/posts/${postId}/comments`, headers: { cookie: context.cookies.get("morgan") }, payload: { body: "A reply", parentId: comment.json().comment.id } });
    const replyActivity = await context.app.inject({ method: "GET", url: "/api/notifications", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(replyActivity.json().page.items[0].type, "REPLY");
    const notifications = await context.app.inject({ method: "GET", url: "/api/notifications", headers: { cookie: context.cookies.get("jules") } });
    assert.equal(notifications.statusCode, 200);
    assert.equal(notifications.json().unreadCount, 3);
    assert.deepEqual(new Set(notifications.json().page.items.map((item: { type: string }) => item.type)), new Set(["FOLLOW", "LIKE", "COMMENT"]));
    const page = await context.app.inject({ method: "GET", url: "/api/notifications?limit=1", headers: { cookie: context.cookies.get("jules") } });
    assert.ok(page.json().page.nextCursor);
    const mark = await context.app.inject({ method: "PATCH", url: `/api/notifications/${notifications.json().page.items[0].id}/read`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(mark.statusCode, 200);
    const readAll = await context.app.inject({ method: "PATCH", url: "/api/notifications/read-all", headers: { cookie: context.cookies.get("jules") } });
    assert.equal(readAll.json().updated, 2);
    assert.equal((await context.app.inject({ method: "GET", url: "/api/notifications", headers: { cookie: context.cookies.get("jules") } })).json().unreadCount, 0);
  });

  it("does not let a user mark another account's notification as read", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    const notification = (await context.app.inject({ method: "GET", url: "/api/notifications", headers: { cookie: context.cookies.get("jules") } })).json().page.items[0];
    const denied = await context.app.inject({ method: "PATCH", url: `/api/notifications/${notification.id}/read`, headers: { cookie: context.cookies.get("riley") } });
    assert.equal(denied.statusCode, 404);
  });
});
