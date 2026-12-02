import { createHash, randomBytes } from "node:crypto";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type preHandlerHookHandler } from "fastify";
import { registerGoogleAuthRoutes, type GoogleOAuthClient, type GoogleOAuthConfiguration } from "./google-routes.js";
import { hashPassword, verifyPassword } from "./password.js";
import { normalizeUsername, usernameError } from "./username.js";
import { toSafeUser, type AuthStore, type GoogleAuthStore, type SafeUser } from "./store.js";

const COOKIE_NAME = "gengram_session";
const SESSION_DAYS = 7;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_HASH = `scrypt$16384$8$1$${"0".repeat(32)}$${"0".repeat(128)}`;

declare module "fastify" {
  interface FastifyRequest {
    authUser: SafeUser | null;
  }
}

type AuthAppOptions = {
  store: AuthStore;
  webOrigin?: string;
  production?: boolean;
  rateLimitMax?: number;
  logger?: boolean;
  googleStore?: GoogleAuthStore;
  googleConfig?: GoogleOAuthConfiguration | null;
  googleClientFactory?: (config: GoogleOAuthConfiguration) => GoogleOAuthClient;
};

function tokenDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function responseError(code: string, message: string, statusCode: number, fields?: Record<string, string>) {
  return { statusCode, body: { error: { code, message, ...(fields ? { fields } : {}) } } };
}

function validateRegistration(body: unknown):
  | { value: { username: string; email: string; password: string } }
  | { error: Record<string, string> } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: { form: "Enter your account details." } };
  const input = body as Record<string, unknown>;
  const username = typeof input.username === "string" ? normalizeUsername(input.username) : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const errors: Record<string, string> = {};

  const invalidUsername = usernameError(username);
  if (invalidUsername) errors.username = invalidUsername;
  if (email.length > 254 || !EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";
  if (password.length < 12 || password.length > 128) errors.password = "Use a password between 12 and 128 characters.";
  if (Object.keys(errors).length) return { error: errors };
  return { value: { username, email, password } };
}

function validateLogin(body: unknown):
  | { value: { login: string; password: string } }
  | { error: Record<string, string> } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: { form: "Enter your sign-in details." } };
  const input = body as Record<string, unknown>;
  const login = typeof input.login === "string" ? input.login.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const errors: Record<string, string> = {};
  if (login.length < 3 || login.length > 254) errors.login = "Enter your username or email.";
  if (!password || password.length > 128) errors.password = "Enter your password.";
  if (Object.keys(errors).length) return { error: errors };
  return { value: { login, password } };
}

function isUniqueConstraintError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

function setSessionCookie(reply: Parameters<preHandlerHookHandler>[1], token: string, production: boolean) {
  reply.setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function requireAuth(store: AuthStore): preHandlerHookHandler {
  return async (request, reply) => {
    const token = request.cookies[COOKIE_NAME];
    if (!token) {
      return reply.code(401).send({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } });
    }
    const session = await store.findSession(tokenDigest(token));
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) await store.deleteSession(tokenDigest(token));
      reply.clearCookie(COOKIE_NAME, { path: "/api/auth", httpOnly: true, sameSite: "lax" });
      return reply.code(401).send({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } });
    }
    request.authUser = toSafeUser(session.user);
  };
}

export async function buildAuthApp(options: AuthAppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger
      ? {
          redact: { paths: ["req.headers.cookie", "req.headers.authorization"], censor: "[REDACTED]" },
          serializers: {
            req(request) {
              return { method: request.method, url: request.url.split("?")[0] ?? "/" };
            },
          },
        }
      : false,
    bodyLimit: 16_384,
  });
  const production = options.production ?? process.env.NODE_ENV === "production";
  const webOrigin = options.webOrigin ?? process.env.WEB_ORIGIN ?? "http://127.0.0.1:5173";
  app.decorateRequest("authUser", null);
  app.register(cookie);
  app.register(rateLimit, { max: options.rateLimitMax ?? 100, timeWindow: "1 minute" });

  app.addHook("onRequest", async (request, reply) => {
    const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
    const origin = request.headers.origin;
    if (isMutation && origin && origin !== webOrigin) {
      return reply.code(403).send({ error: { code: "ORIGIN_NOT_ALLOWED", message: "This request could not be verified." } });
    }
  });

  app.post("/api/auth/register", {
    config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    const parsed = validateRegistration(request.body);
    if ("error" in parsed) {
      return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Check the highlighted fields.", fields: parsed.error } });
    }

    try {
      const { password, ...accountFields } = parsed.value;
      const passwordHash = await hashPassword(password);
      const user = await options.store.createUser({ ...accountFields, passwordHash });
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + SESSION_MS);
      await options.store.createSession({ userId: user.id, tokenHash: tokenDigest(token), expiresAt });
      setSessionCookie(reply, token, production);
      return reply.code(201).send({ user: toSafeUser(user) });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return reply.code(409).send({ error: { code: "ACCOUNT_EXISTS", message: "That username or email is already in use." } });
      }
      request.log.error({ err: error }, "Registration failed");
      return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "We could not create your account. Try again." } });
    }
  });

  app.post("/api/auth/login", {
    config: { rateLimit: { max: 8, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    const parsed = validateLogin(request.body);
    if ("error" in parsed) {
      return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Check your sign-in details.", fields: parsed.error } });
    }

    try {
      const user = await options.store.findUserByLogin(parsed.value.login);
      const validPassword = await verifyPassword(parsed.value.password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !validPassword) {
        return reply.code(401).send({ error: { code: "INVALID_CREDENTIALS", message: "Those sign-in details did not match." } });
      }
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + SESSION_MS);
      await options.store.createSession({ userId: user.id, tokenHash: tokenDigest(token), expiresAt });
      setSessionCookie(reply, token, production);
      return reply.send({ user: toSafeUser(user) });
    } catch (error) {
      request.log.error({ err: error }, "Login failed");
      return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "We could not sign you in. Try again." } });
    }
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = request.cookies[COOKIE_NAME];
    if (token) await options.store.deleteSession(tokenDigest(token));
    reply.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      path: "/api/auth",
    });
    return reply.code(204).send();
  });

  app.get("/api/auth/me", { preHandler: requireAuth(options.store) }, async (request) => ({ user: request.authUser }));

  registerGoogleAuthRoutes(app, {
    store: options.googleStore,
    config: options.googleConfig,
    production,
    webOrigin,
    clientFactory: options.googleClientFactory,
  });

  return app;
}
