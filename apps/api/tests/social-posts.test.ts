import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { makeSocialApp } from "./helpers/social-app.js";

describe("posts and visibility API", () => {
  let context: Awaited<ReturnType<typeof makeSocialApp>>;
  beforeEach(async () => { context = await makeSocialApp(); });
  afterEach(async () => context.close());

  it("creates a text post with safe defaults and reads it", async () => {
    const created = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "First little update" } });
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().post.visibility, "PUBLIC");
    assert.equal(created.json().post.caption, "First little update");
    const loaded = await context.app.inject({ method: "GET", url: `/api/posts/${created.json().post.id}`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(loaded.statusCode, 200);
    assert.equal(loaded.json().post.author.username, "riley");
    assert.equal("passwordHash" in loaded.json().post.author, false);
  });

  it("accepts multiple app-managed media references but rejects arbitrary external URLs", async () => {
    const created = await context.app.inject({
      method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") },
      payload: { caption: "A few moments", media: [
        { kind: "IMAGE", mediaPath: "/media/demo/first.webp", altText: "Green leaves" },
        { kind: "VIDEO", mediaPath: "/media/demo/clip.mp4", altText: "A short clip" },
      ] },
    });
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().post.media.length, 2);
    const unsafe = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "Remote file", media: [{ kind: "IMAGE", mediaPath: "https://untrusted.example/image.jpg" }] } });
    assert.equal(unsafe.statusCode, 400);
    assert.ok(unsafe.json().error.fields.media);
  });

  it("enforces public, followers-only, and author-only visibility", async () => {
    const followerOnly = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "For followers", visibility: "FOLLOWERS" } });
    const privatePost = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "Just for me", visibility: "PRIVATE" } });
    const followerReadBefore = await context.app.inject({ method: "GET", url: `/api/posts/${followerOnly.json().post.id}`, headers: { cookie: context.cookies.get("jules") } });
    const privateRead = await context.app.inject({ method: "GET", url: `/api/posts/${privatePost.json().post.id}`, headers: { cookie: context.cookies.get("jules") } });
    await context.app.inject({ method: "POST", url: "/api/users/riley/follow", headers: { cookie: context.cookies.get("jules") } });
    const followerReadAfter = await context.app.inject({ method: "GET", url: `/api/posts/${followerOnly.json().post.id}`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(followerReadBefore.statusCode, 404);
    assert.equal(followerReadAfter.statusCode, 200);
    assert.equal(privateRead.statusCode, 404);
  });

  it("allows only the author to edit or delete a post", async () => {
    const created = await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "Before edit" } });
    const id = created.json().post.id;
    const unauthorizedEdit = await context.app.inject({ method: "PATCH", url: `/api/posts/${id}`, headers: { cookie: context.cookies.get("jules") }, payload: { caption: "Hijacked" } });
    const edit = await context.app.inject({ method: "PATCH", url: `/api/posts/${id}`, headers: { cookie: context.cookies.get("riley") }, payload: { caption: "After edit" } });
    const unauthorizedDelete = await context.app.inject({ method: "DELETE", url: `/api/posts/${id}`, headers: { cookie: context.cookies.get("jules") } });
    const deleteOwn = await context.app.inject({ method: "DELETE", url: `/api/posts/${id}`, headers: { cookie: context.cookies.get("riley") } });
    assert.equal(unauthorizedEdit.statusCode, 404);
    assert.equal(edit.json().post.caption, "After edit");
    assert.equal(unauthorizedDelete.statusCode, 404);
    assert.equal(deleteOwn.statusCode, 204);
  });

  it("returns the chronological followed-user feed with cursor pagination", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("jules") }, payload: { caption: "Jules post" } });
    await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("riley") }, payload: { caption: "Riley post" } });
    await context.app.inject({ method: "POST", url: "/api/posts", headers: { cookie: context.cookies.get("morgan") }, payload: { caption: "Morgan post" } });
    const first = await context.app.inject({ method: "GET", url: "/api/feed?limit=1", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().items.length, 1);
    assert.ok(first.json().nextCursor);
    const next = await context.app.inject({ method: "GET", url: `/api/feed?limit=1&cursor=${encodeURIComponent(first.json().nextCursor)}`, headers: { cookie: context.cookies.get("riley") } });
    const captions = [first.json().items[0].caption, next.json().items[0].caption];
    assert.deepEqual(new Set(captions), new Set(["Jules post", "Riley post"]));
    assert.equal(next.json().nextCursor, null);
  });
});
