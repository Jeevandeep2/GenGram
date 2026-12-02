import type { FastifyInstance } from "fastify";
import { requireAuth } from "../auth/routes.js";
import { normalizeUsername, usernameError } from "../auth/username.js";
import type { AuthStore } from "../auth/store.js";
import type { ProfilePatch, ProfileStore } from "./store.js";
import { publicProfile } from "./store.js";

const PROFILE_FIELDS = new Set(["username", "displayName", "bio", "avatarUrl", "website", "location"]);

function isUniqueConstraintError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

function isMissingRecordError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2025");
}

function validateHttpUrl(value: unknown, field: string): { value: string | null } | { error: string } {
  if (value === null || value === "") return { value: null };
  if (typeof value !== "string" || value.length > 2048 || value.trim() !== value) {
    return { error: "Enter a valid URL (up to 2048 characters)." };
  }
  try {
    const url = new URL(value);
    const localHttp = process.env.NODE_ENV !== "production" && url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !localHttp) || !url.hostname || url.username || url.password) {
      return { error: "Use a secure https URL." };
    }
    return { value: url.toString() };
  } catch {
    return { error: "Enter a valid URL." };
  }
}

function parseProfilePatch(body: unknown): { patch: ProfilePatch } | { fields: Record<string, string>; form?: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { fields: {}, form: "Enter profile details to save." };
  }
  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const patch: ProfilePatch = {};

  for (const field of Object.keys(input)) {
    if (!PROFILE_FIELDS.has(field)) fields[field] = "This field cannot be changed here.";
  }
  if (!Object.keys(input).length) return { fields: {}, form: "Make at least one change before saving." };

  if ("username" in input) {
    if (typeof input.username !== "string") fields.username = "Enter a username.";
    else {
      const username = normalizeUsername(input.username);
      const error = usernameError(username);
      if (error) fields.username = error;
      else patch.username = username;
    }
  }
  if ("displayName" in input) {
    if (typeof input.displayName !== "string") fields.displayName = "Enter a display name.";
    else {
      const displayName = input.displayName.trim();
      if (!displayName || displayName.length > 80) fields.displayName = "Use 1–80 characters.";
      else patch.displayName = displayName;
    }
  }
  if ("bio" in input) {
    if (input.bio === null) patch.bio = null;
    else if (typeof input.bio !== "string") fields.bio = "Enter text for your bio.";
    else if (input.bio.trim().length > 280) fields.bio = "Your bio must be 280 characters or fewer.";
    else patch.bio = input.bio.trim() || null;
  }
  if ("location" in input) {
    if (input.location === null) patch.location = null;
    else if (typeof input.location !== "string") fields.location = "Enter a location or clear the field.";
    else if (input.location.trim().length > 100) fields.location = "Use 100 characters or fewer.";
    else patch.location = input.location.trim() || null;
  }
  for (const field of ["website", "avatarUrl"] as const) {
    if (!(field in input)) continue;
    const result = validateHttpUrl(input[field], field);
    if ("error" in result) fields[field] = result.error;
    else patch[field] = result.value;
  }

  return Object.keys(fields).length ? { fields } : { patch };
}

export function registerProfileRoutes(app: FastifyInstance, authStore: AuthStore, profileStore: ProfileStore) {
  app.get<{ Params: { username: string } }>("/api/users/:username", {
    config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const username = normalizeUsername(request.params.username);
    const error = usernameError(username);
    if (error) return reply.code(400).send({ error: { code: "INVALID_USERNAME", message: error } });
    const profile = await profileStore.findByUsername(username);
    if (!profile) return reply.code(404).send({ error: { code: "PROFILE_NOT_FOUND", message: "This profile could not be found." } });
    return { profile: publicProfile(profile) };
  });

  app.get("/api/me/profile", { preHandler: requireAuth(authStore) }, async (request, reply) => {
    const profile = await profileStore.findByUserId(request.authUser!.id);
    if (!profile) return reply.code(404).send({ error: { code: "PROFILE_NOT_FOUND", message: "Your profile could not be found." } });
    return { profile: publicProfile(profile) };
  });

  app.patch("/api/me/profile", {
    preHandler: requireAuth(authStore),
    config: { rateLimit: { max: 15, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    const parsed = parseProfilePatch(request.body);
    if ("fields" in parsed) {
      return reply.code(400).send({ error: {
        code: "VALIDATION_ERROR",
        message: parsed.form ?? "Check the highlighted fields.",
        ...(Object.keys(parsed.fields).length ? { fields: parsed.fields } : {}),
      } });
    }
    try {
      const profile = await profileStore.updateForUser(request.authUser!.id, parsed.patch);
      if (!profile) return reply.code(404).send({ error: { code: "PROFILE_NOT_FOUND", message: "Your profile could not be found." } });
      return { profile: publicProfile(profile) };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return reply.code(409).send({ error: { code: "USERNAME_TAKEN", message: "That username is already in use.", fields: { username: "Choose another username." } } });
      }
      if (isMissingRecordError(error)) {
        return reply.code(404).send({ error: { code: "PROFILE_NOT_FOUND", message: "Your profile could not be found." } });
      }
      request.log.error({ err: error }, "Profile update failed");
      return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "We could not save your profile. Try again." } });
    }
  });
}
