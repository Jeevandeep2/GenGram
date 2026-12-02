import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { makeSocialApp } from "./helpers/social-app.js";

const media = { kind: "IMAGE", reference: "https://cdn.example.test/story.webp", width: 900, height: 1200 };

describe("stories API", () => {
  let context: Awaited<ReturnType<typeof makeSocialApp>>;
  beforeEach(async () => { context = await makeSocialApp(); });
  afterEach(async () => context.close());

  async function create(username = "jules", payload: Record<string, unknown> = {}) {
    return context.app.inject({ method: "POST", url: "/api/stories", headers: { cookie: context.cookies.get(username) }, payload: { media, ...payload } });
  }

  it("creates reference media with server-owned author and 24-hour expiration", async () => {
    const before = Date.now();
    const response = await create("jules", { expiresAt: "2000-01-01T00:00:00.000Z", authorId: context.accounts.get("riley")!.id });
    const story = response.json().story;
    assert.equal(response.statusCode, 201);
    assert.equal(story.author.username, "jules");
    assert.equal(story.media.reference, media.reference);
    assert.equal(story.visibility, "FOLLOWERS");
    assert.ok(new Date(story.expiresAt).getTime() >= before + 24 * 60 * 60 * 1000 - 1000);
    assert.ok(new Date(story.expiresAt).getTime() <= before + 24 * 60 * 60 * 1000 + 1000);
    assert.equal("provider" in story.media, false);
    assert.equal("authorId" in story, false);
  });

  it("requires authentication and rejects unsafe media, metadata, and visibility", async () => {
    const unauth = await context.app.inject({ method: "POST", url: "/api/stories", payload: { media } });
    assert.equal(unauth.statusCode, 401);
    for (const reference of ["javascript:alert(1)", "http://cdn.example.test/a.webp", "/media/../secret.webp", "https://cdn.example.test/a.mp4"]) {
      const bad = await create("riley", { media: { ...media, reference } });
      assert.equal(bad.statusCode, 400, reference);
    }
    assert.equal((await create("riley", { media: { ...media, width: 99_999 } })).statusCode, 400);
    assert.equal((await create("riley", { media: { kind: "toString", reference: "https://cdn.example.test/a.webp" } })).statusCode, 400);
    assert.equal((await create("riley", { visibility: "EVERYONE" })).statusCode, 400);
  });

  it("supports validated image, video, audio, and local development references", async () => {
    for (const candidate of [
      { kind: "VIDEO", reference: "https://cdn.example.test/clip.mp4", durationMs: 12_000 },
      { kind: "AUDIO", reference: "https://cdn.example.test/sound.ogg", durationMs: 4_500 },
      { kind: "IMAGE", reference: "/media/demo/poster.avif" },
    ]) {
      const response = await create("riley", { media: candidate });
      assert.equal(response.statusCode, 201);
      assert.equal(response.json().story.media.kind, candidate.kind);
    }
  });

  it("lists active stories by author and omits expired stories", async () => {
    const active = await create("riley", { visibility: "PUBLIC" });
    const expired = await create("jules", { visibility: "PUBLIC" });
    context.storyStore.expire(expired.json().story.id);
    const response = await context.app.inject({ method: "GET", url: "/api/stories", headers: { cookie: context.cookies.get("morgan") } });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json().groups.map((group: { author: { username: string } }) => group.author.username), ["riley"]);
    assert.equal(response.json().groups[0].stories[0].id, active.json().story.id);
  });

  it("enforces public, followers-only, private, and blocked story visibility", async () => {
    const followersOnly = await create("jules");
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${followersOnly.json().story.id}`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 404);
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${followersOnly.json().story.id}`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 200);
    const privateStory = await create("jules", { visibility: "PRIVATE" });
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${privateStory.json().story.id}`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 404);
    await context.app.inject({ method: "POST", url: "/api/users/jules/block", headers: { cookie: context.cookies.get("riley") } });
    const list = await context.app.inject({ method: "GET", url: "/api/stories", headers: { cookie: context.cookies.get("riley") } });
    assert.equal(list.json().groups.some((group: { author: { username: string } }) => group.author.username === "jules"), false);
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${followersOnly.json().story.id}`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 404);
  });

  it("rejects expired detail and only lets the owner delete a story", async () => {
    const response = await create("jules", { visibility: "PUBLIC" });
    const id = response.json().story.id;
    assert.equal((await context.app.inject({ method: "DELETE", url: `/api/stories/${id}`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 404);
    assert.equal((await context.app.inject({ method: "DELETE", url: `/api/stories/${id}` })).statusCode, 401);
    context.storyStore.expire(id);
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${id}`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 404);
    assert.equal((await context.app.inject({ method: "DELETE", url: `/api/stories/${id}`, headers: { cookie: context.cookies.get("jules") } })).statusCode, 204);
  });

  it("records a unique view for the authenticated viewer and limits analytics to the owner", async () => {
    await context.app.inject({ method: "POST", url: "/api/users/jules/follow", headers: { cookie: context.cookies.get("riley") } });
    const story = (await create("jules")).json().story;
    await context.app.inject({ method: "POST", url: `/api/stories/${story.id}/views`, headers: { cookie: context.cookies.get("riley") }, payload: { viewerId: context.accounts.get("morgan")!.id } });
    await context.app.inject({ method: "POST", url: `/api/stories/${story.id}/views`, headers: { cookie: context.cookies.get("riley") } });
    const analytics = await context.app.inject({ method: "GET", url: `/api/stories/${story.id}/views`, headers: { cookie: context.cookies.get("jules") } });
    assert.equal(analytics.json().count, 1);
    assert.deepEqual(analytics.json().items.map((user: { username: string }) => user.username), ["riley"]);
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${story.id}/views`, headers: { cookie: context.cookies.get("riley") } })).statusCode, 404);
    const detail = await context.app.inject({ method: "GET", url: `/api/stories/${story.id}`, headers: { cookie: context.cookies.get("riley") } });
    assert.equal(detail.json().story.isViewed, true);
    assert.equal(detail.json().story.viewCount, null);
  });

  it("accepts allow-listed reactions and replies and reuses activity notifications", async () => {
    const story = (await create("jules", { visibility: "PUBLIC" })).json().story;
    const headers = { cookie: context.cookies.get("riley") };
    assert.equal((await context.app.inject({ method: "PUT", url: `/api/stories/${story.id}/reaction`, headers, payload: { emoji: "💚" } })).statusCode, 200);
    assert.equal((await context.app.inject({ method: "PUT", url: `/api/stories/${story.id}/reaction`, headers, payload: { emoji: "😂" } })).statusCode, 200);
    assert.equal((await context.app.inject({ method: "GET", url: `/api/stories/${story.id}`, headers })).json().story.myReaction, "😂");
    assert.equal((await context.app.inject({ method: "PUT", url: `/api/stories/${story.id}/reaction`, headers, payload: { emoji: "<script>" } })).statusCode, 400);
    assert.equal((await context.app.inject({ method: "POST", url: `/api/stories/${story.id}/replies`, headers, payload: { body: "Lovely moment" } })).statusCode, 201);
    const activities = await context.app.inject({ method: "GET", url: "/api/notifications", headers: { cookie: context.cookies.get("jules") } });
    assert.deepEqual(new Set(activities.json().page.items.map((item: { type: string }) => item.type)), new Set(["STORY_REACTION", "STORY_REPLY"]));
    assert.ok(activities.json().page.items.every((item: { storyId: string }) => item.storyId === story.id));
    assert.equal(activities.json().page.items.find((item: { type: string }) => item.type === "STORY_REPLY")?.storyReply?.body, "Lovely moment");
    const actorInbox = await context.app.inject({ method: "GET", url: "/api/notifications", headers });
    assert.equal(actorInbox.json().page.items.length, 0);
  });

  it("respects story interaction settings, blocking, and expiration", async () => {
    const story = (await create("jules", { visibility: "PUBLIC", allowReplies: false, allowReactions: false })).json().story;
    const headers = { cookie: context.cookies.get("riley") };
    assert.equal((await context.app.inject({ method: "PUT", url: `/api/stories/${story.id}/reaction`, headers, payload: { emoji: "✨" } })).statusCode, 403);
    assert.equal((await context.app.inject({ method: "POST", url: `/api/stories/${story.id}/replies`, headers, payload: { body: "Hi" } })).statusCode, 403);
    await context.app.inject({ method: "POST", url: "/api/users/jules/block", headers });
    assert.equal((await context.app.inject({ method: "POST", url: `/api/stories/${story.id}/views`, headers })).statusCode, 404);
    assert.equal((await context.app.inject({ method: "PUT", url: `/api/stories/${story.id}/reaction`, headers, payload: { emoji: "✨" } })).statusCode, 404);
    assert.equal((await context.app.inject({ method: "POST", url: `/api/stories/${story.id}/replies`, headers, payload: { body: "Hi" } })).statusCode, 404);
  });
});
