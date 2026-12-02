import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import type { AuthStore } from "../auth/store.js";
import { requireAuth } from "../auth/routes.js";
import { referenceMediaProvider, type MediaReferenceInput } from "../media/reference.js";
import { StoryError, STORY_MEDIA_KINDS, type StoryCreateInput, type StoryStore, type StoryVisibility } from "./store.js";

const VISIBILITIES = new Set<StoryVisibility>(["PUBLIC", "FOLLOWERS", "PRIVATE"]);
const REACTIONS = new Set(["💚", "💛", "💙", "✨", "👏", "😂", "😮", "🙌"]);
const MEDIA_KINDS = new Set<string>(STORY_MEDIA_KINDS);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sendStoryError(error: unknown, reply: Parameters<preHandlerHookHandler>[1]) {
  if (error instanceof StoryError) {
    if (error.code === "INTERACTION_DISABLED") return reply.code(403).send({ error: { code: "INTERACTION_DISABLED", message: "This story does not accept that interaction." } });
    if (error.code === "FORBIDDEN") return reply.code(403).send({ error: { code: "FORBIDDEN", message: "You cannot access this story." } });
    return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
  }
  return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "We could not complete that request." } });
}

function parseCreate(body: unknown): StoryCreateInput | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  if (!input.media || typeof input.media !== "object" || Array.isArray(input.media)) return null;
  const mediaInput = input.media as Record<string, unknown>;
  if (typeof mediaInput.kind !== "string" || !MEDIA_KINDS.has(mediaInput.kind) || typeof mediaInput.reference !== "string") return null;
  for (const key of ["width", "height", "durationMs"] as const) {
    if (mediaInput[key] !== undefined && mediaInput[key] !== null && typeof mediaInput[key] !== "number") return null;
  }
  const media = referenceMediaProvider.normalize({
    kind: mediaInput.kind as MediaReferenceInput["kind"],
    reference: mediaInput.reference,
    width: mediaInput.width as number | null | undefined,
    height: mediaInput.height as number | null | undefined,
    durationMs: mediaInput.durationMs as number | null | undefined,
  });
  if (!media) return null;
  const visibility = input.visibility === undefined ? "FOLLOWERS" : input.visibility;
  if (typeof visibility !== "string" || !VISIBILITIES.has(visibility as StoryVisibility)) return null;
  const caption = input.caption === undefined || input.caption === null ? null : input.caption;
  if (caption !== null && (typeof caption !== "string" || caption.length > 500)) return null;
  if (input.allowReplies !== undefined && typeof input.allowReplies !== "boolean") return null;
  if (input.allowReactions !== undefined && typeof input.allowReactions !== "boolean") return null;
  return {
    media,
    caption: typeof caption === "string" && caption.trim() ? caption.trim() : null,
    visibility: visibility as StoryVisibility,
    allowReplies: input.allowReplies !== false,
    allowReactions: input.allowReactions !== false,
  };
}

export function registerStoryRoutes(app: FastifyInstance, authStore: AuthStore, store: StoryStore) {
  const auth = requireAuth(authStore);

  app.post("/api/stories", { preHandler: auth, config: { rateLimit: { max: 10, timeWindow: "1 hour" } } }, async (request, reply) => {
    const input = parseCreate(request.body);
    if (!input) return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Provide supported story media, caption, visibility, and interaction settings." } });
    try {
      const story = await store.create(request.authUser!.id, input);
      return reply.code(201).send({ story });
    } catch (error) { return sendStoryError(error, reply); }
  });

  app.get("/api/stories", { preHandler: auth }, async (request, reply) => {
    try { return { groups: await store.list(request.authUser!.id) }; }
    catch (error) { return sendStoryError(error, reply); }
  });

  app.get<{ Params: { storyId: string } }>("/api/stories/:storyId", { preHandler: auth }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId)) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    const story = await store.detail(request.params.storyId, request.authUser!.id);
    if (!story) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    return { story };
  });

  app.post<{ Params: { storyId: string } }>("/api/stories/:storyId/views", { preHandler: auth, config: { rateLimit: { max: 120, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId)) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    try { await store.recordView(request.params.storyId, request.authUser!.id); return reply.code(204).send(); }
    catch (error) { return sendStoryError(error, reply); }
  });

  app.get<{ Params: { storyId: string } }>("/api/stories/:storyId/views", { preHandler: auth }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId)) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    try { return await store.viewers(request.params.storyId, request.authUser!.id); }
    catch (error) { return sendStoryError(error, reply); }
  });

  app.delete<{ Params: { storyId: string } }>("/api/stories/:storyId", { preHandler: auth }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId) || !await store.delete(request.params.storyId, request.authUser!.id)) {
      return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    }
    return reply.code(204).send();
  });

  app.put<{ Params: { storyId: string } }>("/api/stories/:storyId/reaction", { preHandler: auth, config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId)) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    const body = request.body as Record<string, unknown> | null;
    if (!body || typeof body.emoji !== "string" || !REACTIONS.has(body.emoji)) return reply.code(400).send({ error: { code: "INVALID_REACTION", message: "Choose one of the available reactions." } });
    try { await store.react(request.params.storyId, request.authUser!.id, body.emoji); return { reacted: true }; }
    catch (error) { return sendStoryError(error, reply); }
  });

  app.delete<{ Params: { storyId: string } }>("/api/stories/:storyId/reaction", { preHandler: auth }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId)) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    try { await store.removeReaction(request.params.storyId, request.authUser!.id); return reply.code(204).send(); }
    catch (error) { return sendStoryError(error, reply); }
  });

  app.post<{ Params: { storyId: string } }>("/api/stories/:storyId/replies", { preHandler: auth, config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (!UUID_RE.test(request.params.storyId)) return reply.code(404).send({ error: { code: "STORY_NOT_FOUND", message: "This story is unavailable." } });
    const body = request.body as Record<string, unknown> | null;
    if (!body || typeof body.body !== "string" || !body.body.trim() || body.body.length > 500) return reply.code(400).send({ error: { code: "INVALID_REPLY", message: "Replies must contain 1 to 500 characters." } });
    try { return reply.code(201).send({ reply: await store.reply(request.params.storyId, request.authUser!.id, body.body.trim()) }); }
    catch (error) { return sendStoryError(error, reply); }
  });
}
