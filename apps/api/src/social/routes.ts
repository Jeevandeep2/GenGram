import type { FastifyInstance } from "fastify";
import { requireAuth } from "../auth/routes.js";
import { normalizeUsername, usernameError } from "../auth/username.js";
import type { AuthStore } from "../auth/store.js";
import { decodeCursor, parsePage } from "./pagination.js";
import { SocialError, type MediaInput, type SocialStore, type Visibility } from "./store.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VISIBILITY = new Set<Visibility>(["PUBLIC", "FOLLOWERS", "PRIVATE"]);
const MEDIA_PATH = /^\/media\/(?!.*\.\.)(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp|gif|mp4|webm)$/i;

function invalidId(value: string): boolean { return !UUID_RE.test(value); }

function sendSocialError(error: unknown, reply: Parameters<import("fastify").preHandlerHookHandler>[1]) {
  if (error instanceof SocialError) {
    if (error.code === "BLOCKED") return reply.code(403).send({ error: { code: "INTERACTION_BLOCKED", message: "This action is unavailable for this account." } });
    if (error.code === "SELF_ACTION") return reply.code(400).send({ error: { code: "INVALID_TARGET", message: "You cannot perform this action on your own account." } });
    if (error.code === "INVALID_CURSOR") return reply.code(400).send({ error: { code: "INVALID_PAGE", message: "The page cursor or limit is invalid." } });
    return reply.code(404).send({ error: { code: "NOT_FOUND", message: "This item could not be found." } });
  }
  return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "We could not complete that request." } });
}

function parseMedia(value: unknown): { media: MediaInput[] } | { error: string } {
  if (value === undefined) return { media: [] };
  if (!Array.isArray(value) || value.length > 10) return { error: "Add no more than 10 media references." };
  const media: MediaInput[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "Each media item must include a safe local media path." };
    const candidate = item as Record<string, unknown>;
    const kind = candidate.kind;
    const mediaPath = candidate.mediaPath;
    const altText = candidate.altText;
    if ((kind !== "IMAGE" && kind !== "VIDEO") || typeof mediaPath !== "string" || mediaPath.length > 512 || !MEDIA_PATH.test(mediaPath)) {
      return { error: "Media must use an app-managed /media path with a supported image or video extension." };
    }
    const videoPath = /\.(mp4|webm)$/i.test(mediaPath);
    if ((kind === "VIDEO") !== videoPath) return { error: "The media kind must match its file extension." };
    if (altText !== undefined && altText !== null && (typeof altText !== "string" || altText.length > 300)) {
      return { error: "Alt text must be 300 characters or fewer." };
    }
    media.push({ kind, mediaPath, altText: typeof altText === "string" && altText.trim() ? altText.trim() : null });
  }
  return { media };
}

function parsePost(body: unknown): { caption: string; visibility: Visibility; media: MediaInput[] } | { fields: Record<string, string> } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { fields: { form: "Enter a caption or attach media." } };
  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const caption = typeof input.caption === "string" ? input.caption.trim() : "";
  const visibility = input.visibility === undefined ? "PUBLIC" : input.visibility;
  if (typeof input.caption !== "undefined" && typeof input.caption !== "string") fields.caption = "Enter text for your caption.";
  if (caption.length > 2200) fields.caption = "Captions must be 2200 characters or fewer.";
  if (typeof visibility !== "string" || !VISIBILITY.has(visibility as Visibility)) fields.visibility = "Choose a supported audience.";
  const parsedMedia = parseMedia(input.media);
  if ("error" in parsedMedia) fields.media = parsedMedia.error;
  if (!caption && !("error" in parsedMedia) && !parsedMedia.media.length) fields.caption = "Add a caption or at least one media item.";
  return Object.keys(fields).length
    ? { fields }
    : { caption, visibility: visibility as Visibility, media: "error" in parsedMedia ? [] : parsedMedia.media };
}

async function resolveTarget(usernameValue: string, store: SocialStore) {
  const username = normalizeUsername(usernameValue);
  if (usernameError(username)) return { invalid: true as const };
  const user = await store.userByUsername(username);
  return user ? { user } : { missing: true as const };
}

function parseComment(body: unknown): { body: string; parentId: string | null } | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  if (typeof input.body !== "string") return null;
  const text = input.body.trim();
  if (!text || text.length > 1000) return null;
  const parentId = input.parentId === undefined || input.parentId === null || input.parentId === "" ? null : input.parentId;
  if (parentId !== null && (typeof parentId !== "string" || invalidId(parentId))) return null;
  return { body: text, parentId: parentId as string | null };
}

export function registerSocialRoutes(app: FastifyInstance, authStore: AuthStore, store: SocialStore) {
  const auth = requireAuth(authStore);

  app.get<{ Params: { username: string } }>("/api/users/:username/follow", { preHandler: auth }, async (request, reply) => {
    const target = await resolveTarget(request.params.username, store);
    if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
    if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
    const state = await store.relationshipSummary(request.authUser!.id, target.user.id);
    return { followersCount: state.followers, followingCount: state.following, isFollowing: state.isFollowing, blockedByMe: state.blockedByMe };
  });

  app.post<{ Params: { username: string } }>("/api/users/:username/follow", { preHandler: auth, config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    const target = await resolveTarget(request.params.username, store);
    if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
    if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
    if (request.authUser!.id === target.user.id) return reply.code(400).send({ error: { code: "INVALID_TARGET", message: "You cannot follow yourself." } });
    try {
      const created = await store.follow(request.authUser!.id, target.user.id);
      return reply.code(created ? 201 : 200).send({ following: true, created });
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.delete<{ Params: { username: string } }>("/api/users/:username/follow", { preHandler: auth, config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (request, reply) => {
    const target = await resolveTarget(request.params.username, store);
    if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
    if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
    if (request.authUser!.id === target.user.id) return reply.code(400).send({ error: { code: "INVALID_TARGET", message: "You cannot unfollow yourself." } });
    await store.unfollow(request.authUser!.id, target.user.id);
    return reply.code(204).send();
  });

  for (const direction of ["followers", "following"] as const) {
    app.get<{ Params: { username: string }; Querystring: { cursor?: string; limit?: string } }>(`/api/users/:username/${direction}`, { preHandler: auth }, async (request, reply) => {
      const target = await resolveTarget(request.params.username, store);
      if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
      if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
      try {
        const page = parsePage(request.query as Record<string, unknown>);
        const result = await store.connections(target.user.id, request.authUser!.id, direction, page.cursor, page.limit);
        return result;
      } catch (error) { return sendSocialError(error, reply); }
    });
  }

  app.post<{ Params: { username: string } }>("/api/users/:username/block", { preHandler: auth, config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
    const target = await resolveTarget(request.params.username, store);
    if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
    if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
    if (request.authUser!.id === target.user.id) return reply.code(400).send({ error: { code: "INVALID_TARGET", message: "You cannot block yourself." } });
    await store.block(request.authUser!.id, target.user.id);
    return reply.code(204).send();
  });

  app.delete<{ Params: { username: string } }>("/api/users/:username/block", { preHandler: auth }, async (request, reply) => {
    const target = await resolveTarget(request.params.username, store);
    if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
    if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
    await store.unblock(request.authUser!.id, target.user.id);
    return reply.code(204).send();
  });

  app.get("/api/me/blocks", { preHandler: auth }, async (request) => ({ users: await store.blockedUsers(request.authUser!.id) }));

  app.get<{ Querystring: { q?: string; cursor?: string; limit?: string } }>("/api/search/users", { preHandler: auth, config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    const query = typeof request.query.q === "string" ? request.query.q.trim() : "";
    if (query.length < 2 || query.length > 80) return reply.code(400).send({ error: { code: "INVALID_QUERY", message: "Search for 2–80 characters." } });
    try {
      const page = parsePage(request.query as Record<string, unknown>);
      return await store.searchUsers(query, request.authUser!.id, page.cursor, page.limit);
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.post("/api/posts", { preHandler: auth, config: { rateLimit: { max: 20, timeWindow: "1 hour" } } }, async (request, reply) => {
    const parsed = parsePost(request.body);
    if ("fields" in parsed) return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Check the post details.", fields: parsed.fields } });
    try {
      const post = await store.createPost(request.authUser!.id, parsed);
      return reply.code(201).send({ post });
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.get("/api/feed", { preHandler: auth }, async (request, reply) => {
    try {
      const page = parsePage(request.query as Record<string, unknown>);
      return await store.feed(request.authUser!.id, page.cursor, page.limit);
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.get<{ Params: { postId: string } }>("/api/posts/:postId", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    const post = await store.post(request.params.postId, request.authUser!.id);
    if (!post) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    return { post };
  });

  app.get<{ Params: { username: string }; Querystring: { cursor?: string; limit?: string } }>("/api/users/:username/posts", { preHandler: auth }, async (request, reply) => {
    const target = await resolveTarget(request.params.username, store);
    if ("invalid" in target) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: "That username is not valid." } });
    if ("missing" in target) return reply.code(404).send({ error: { code: "USER_NOT_FOUND", message: "This account could not be found." } });
    try {
      const page = parsePage(request.query as Record<string, unknown>);
      return await store.postsByUser(target.user.id, request.authUser!.id, page.cursor, page.limit);
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.patch<{ Params: { postId: string } }>("/api/posts/:postId", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    const body = request.body as Record<string, unknown> | null;
    const caption = body && typeof body.caption === "string" ? body.caption.trim() : null;
    if (caption === null || caption.length > 2200) return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Captions must be 1–2200 characters.", fields: { caption: "Enter a caption within the allowed length." } } });
    try {
      const post = await store.updatePost(request.params.postId, request.authUser!.id, caption);
      if (!post) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
      return { post };
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.delete<{ Params: { postId: string } }>("/api/posts/:postId", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId) || !await store.deletePost(request.params.postId, request.authUser!.id)) {
      return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    }
    return reply.code(204).send();
  });

  app.put<{ Params: { postId: string } }>("/api/posts/:postId/reaction", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    const post = await store.post(request.params.postId, request.authUser!.id);
    if (!post) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    if (await store.isBlocked(request.authUser!.id, post.author.id)) return reply.code(403).send({ error: { code: "INTERACTION_BLOCKED", message: "This action is unavailable for this account." } });
    await store.like(post.id, request.authUser!.id);
    return { liked: true };
  });

  app.delete<{ Params: { postId: string } }>("/api/posts/:postId/reaction", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    const post = await store.post(request.params.postId, request.authUser!.id);
    if (!post) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    await store.unlike(post.id, request.authUser!.id);
    return reply.code(204).send();
  });

  app.get<{ Params: { postId: string }; Querystring: { cursor?: string; limit?: string } }>("/api/posts/:postId/comments", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId) || !await store.post(request.params.postId, request.authUser!.id)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    try {
      const page = parsePage(request.query as Record<string, unknown>);
      return await store.comments(request.params.postId, request.authUser!.id, page.cursor, page.limit);
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.post<{ Params: { postId: string } }>("/api/posts/:postId/comments", { preHandler: auth, config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (invalidId(request.params.postId)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    const post = await store.post(request.params.postId, request.authUser!.id);
    if (!post) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    if (await store.isBlocked(request.authUser!.id, post.author.id)) return reply.code(403).send({ error: { code: "INTERACTION_BLOCKED", message: "This action is unavailable for this account." } });
    const parsed = parseComment(request.body);
    if (!parsed) return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Comments must contain 1–1000 characters and a valid optional reply target." } });
    try {
      const comment = await store.addComment(post.id, request.authUser!.id, parsed.body, parsed.parentId);
      return reply.code(201).send({ comment });
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.delete<{ Params: { commentId: string } }>("/api/comments/:commentId", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.commentId) || !await store.deleteComment(request.params.commentId, request.authUser!.id)) {
      return reply.code(404).send({ error: { code: "COMMENT_NOT_FOUND", message: "This comment could not be found." } });
    }
    return reply.code(204).send();
  });

  app.put<{ Params: { postId: string } }>("/api/posts/:postId/save", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId) || !await store.post(request.params.postId, request.authUser!.id)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    await store.save(request.params.postId, request.authUser!.id);
    return { saved: true };
  });

  app.delete<{ Params: { postId: string } }>("/api/posts/:postId/save", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.postId) || !await store.post(request.params.postId, request.authUser!.id)) return reply.code(404).send({ error: { code: "POST_NOT_FOUND", message: "This post could not be found." } });
    await store.unsave(request.params.postId, request.authUser!.id);
    return reply.code(204).send();
  });

  app.get<{ Querystring: { cursor?: string; limit?: string } }>("/api/me/saved", { preHandler: auth }, async (request, reply) => {
    try {
      const page = parsePage(request.query as Record<string, unknown>);
      return await store.saved(request.authUser!.id, page.cursor, page.limit);
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.get<{ Querystring: { cursor?: string; limit?: string } }>("/api/notifications", { preHandler: auth }, async (request, reply) => {
    try {
      const page = parsePage(request.query as Record<string, unknown>);
      return await store.notifications(request.authUser!.id, page.cursor, page.limit);
    } catch (error) { return sendSocialError(error, reply); }
  });

  app.patch("/api/notifications/read-all", { preHandler: auth }, async (request) => ({ updated: await store.markAllNotificationsRead(request.authUser!.id) }));

  app.patch<{ Params: { notificationId: string } }>("/api/notifications/:notificationId/read", { preHandler: auth }, async (request, reply) => {
    if (invalidId(request.params.notificationId) || !await store.markNotificationRead(request.params.notificationId, request.authUser!.id)) {
      return reply.code(404).send({ error: { code: "NOTIFICATION_NOT_FOUND", message: "This notification could not be found." } });
    }
    return { read: true };
  });
}
