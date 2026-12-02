import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { makeSocialApp } from "./helpers/social-app.js";

describe("post reactions, comments, and saves", () => {
  let context: Awaited<ReturnType<typeof makeSocialApp>>;
  let postId: string;
  beforeEach(async () => {
    context = await makeSocialApp();
    const created = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "A public moment" } });
    postId = created.json().post.id;
  });
  afterEach(async () => context.close());

  it("likes once, reports current reaction state, then unlikes", async () => {
    const like = await context.app.inject({ method: "PUT", url: `/api/posts/${postId}/reaction`, headers: { cookie: context.cookies.get("jules") } });
    await context.app.inject({ method: "PUT", url: `/api/posts/${postId}/reaction`, headers: { cookie: context.cookies.get("jules") } });
    const liked = await context.app.inject({ method: "GET", url: `/api/posts/${postId}`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(like.statusCode, 200);
    assert.equal(liked.json().post.isLiked, true);
    assert.equal(liked.json().post.reactionCount, 1);
    assert.equal(context.store.activities.filter((item) => item.type === "LIKE").length, 1);
    const unlike = await context.app.inject({ method: "DELETE", url: `/api/posts/${postId}/reaction`, headers: { cookie: context.cookies.get("jules") } });
    const after = await context.app.inject({ method: "GET", url: `/api/posts/${postId}`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(unlike.statusCode, 204);
    assert.equal(after.json().post.isLiked, false);
    assert.equal(after.json().post.reactionCount, 0);
  });

  it("creates comments and replies, paginates them, and allows only the author to delete", async () => {
    const first = await context.app.inject({ method: "POST", url: `/api/posts/${postId}/comments`, headers: { cookie: context.cookies.get("jules") }, payload: { body: "Nice thought" } });
    const second = await context.app.inject({ method: "POST", url: `/api/posts/${postId}/comments`, headers: { cookie: context.cookies.get("morgan") }, payload: { body: "Adding to this" } });
    const reply = await context.app.inject({ method: "POST", url: `/api/posts/${postId}/comments`, headers: { cookie: context.cookies.get("riley") }, payload: { body: "Thanks!", parentId: first.json().comment.id } });
    assert.equal(first.statusCode, 201);
    assert.equal(reply.json().comment.parentId, first.json().comment.id);
    const detail = await context.app.inject({ method: "GET", url: `/api/posts/${postId}`, headers: { cookie: context.cookies.get("riley") } });
    assert.equal(detail.json().post.commentCount, 3);
    const page = await context.app.inject({ method: "GET", url: `/api/posts/${postId}/comments?limit=2`, headers: { cookie: context.cookies.get("riley") } });
    assert.equal(page.json().items.length, 2);
    assert.ok(page.json().nextCursor);
    const denied = await context.app.inject({ method: "DELETE", url: `/api/comments/${second.json().comment.id}`, headers: { cookie: context.cookies.get("riley") } });
    const deleted = await context.app.inject({ method: "DELETE", url: `/api/comments/${second.json().comment.id}`, headers: { cookie: context.cookies.get("morgan") } });
    assert.equal(denied.statusCode, 404);
    assert.equal(deleted.statusCode, 204);
  });

  it("does not permit comments on posts the viewer cannot access", async () => {
    const privatePost = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "Private note", visibility: "PRIVATE" } });
    const hidden = await context.app.inject({ method: "POST", url: `/api/posts/${privatePost.json().post.id}/comments`, headers: { cookie: context.cookies.get("jules") }, payload: { body: "Can I see this?" } });
    assert.equal(hidden.statusCode, 404);
  });

  it("saves and unsaves posts and exposes saved state and saved-post pagination", async () => {
    const save = await context.app.inject({ method: "PUT", url: `/api/posts/${postId}/save`, headers: { cookie: context.cookies.get("jules") } });
    await context.app.inject({ method: "PUT", url: `/api/posts/${postId}/save`, headers: { cookie: context.cookies.get("jules") } });
    const current = await context.app.inject({ method: "GET", url: `/api/posts/${postId}`, headers: { cookie: context.cookies.get("jules") } });
    const saved = await context.app.inject({ method: "GET", url: "/api/me/saved", headers: { cookie: context.cookies.get("jules") } });
    assert.equal(save.statusCode, 200);
    assert.equal(current.json().post.isSaved, true);
    assert.equal(saved.json().items[0].id, postId);
    const unsave = await context.app.inject({ method: "DELETE", url: `/api/posts/${postId}/save`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(unsave.statusCode, 204);
    assert.equal((await context.app.inject({ method: "GET", url: "/api/me/saved", headers: { cookie: context.cookies.get("jules") } })).json().items.length, 0);
  });
});
