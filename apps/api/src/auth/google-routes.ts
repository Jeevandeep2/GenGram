import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { toSafeUser, type GoogleAuthStore, type OAuthLoginAttempt, type UserRecord } from "./store.js";

const SESSION_COOKIE = "gengram_session";
const GOOGLE_STATE_COOKIE = "gengram_google_state";
const GOOGLE_STATE_PATH = "/api/auth/google";
const GOOGLE_ATTEMPT_LIFETIME_MS = 10 * 60 * 1000;
const SESSION_LIFETIME_DAYS = 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ERROR_CODES = new Set([
  "google_not_configured",
  "google_cancelled",
  "google_email_exists",
  "google_failed",
]);

export type GoogleOAuthConfiguration = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

export type GoogleOAuthClient = Pick<
  OAuth2Client,
  "generateAuthUrl" | "generateCodeVerifierAsync" | "getToken" | "verifyIdToken"
>;

export function readGoogleOAuthConfiguration(env: NodeJS.ProcessEnv = process.env): GoogleOAuthConfiguration | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  const redirectUri = env.GOOGLE_REDIRECT_URI?.trim() ?? "";
  if (!clientId || !clientSecret || !redirectUri) return null;

  try {
    const redirect = new URL(redirectUri);
    const localHttp = redirect.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(redirect.hostname);
    if ((redirect.protocol !== "https:" && !localHttp) || redirect.username || redirect.password || redirect.search || redirect.hash) {
      return null;
    }
  } catch {
    return null;
  }

  return { clientId, clientSecret, redirectUri };
}

type GoogleRouteOptions = {
  store?: GoogleAuthStore;
  config?: GoogleOAuthConfiguration | null;
  production: boolean;
  webOrigin: string;
  clientFactory?: (config: GoogleOAuthConfiguration) => GoogleOAuthClient;
};

function makeClient(config: GoogleOAuthConfiguration): GoogleOAuthClient {
  return new OAuth2Client(config.clientId, config.clientSecret, config.redirectUri);
}

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function sameSecret(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length > 0 && leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function setStateCookie(reply: FastifyReply, state: string, production: boolean): void {
  reply.setCookie(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: GOOGLE_STATE_PATH,
    maxAge: GOOGLE_ATTEMPT_LIFETIME_MS / 1000,
  });
}

function clearStateCookie(reply: FastifyReply, production: boolean): void {
  reply.clearCookie(GOOGLE_STATE_COOKIE, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: GOOGLE_STATE_PATH,
  });
}

function redirectWithError(reply: FastifyReply, webOrigin: string, code: string): FastifyReply {
  const safeCode = ERROR_CODES.has(code) ? code : "google_failed";
  const destination = new URL("/", webOrigin);
  destination.searchParams.set("auth_error", safeCode);
  return reply.redirect(destination.toString());
}

function usernameBase(email: string): string {
  const localPart = email.slice(0, email.lastIndexOf("@")).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const candidate = localPart.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16);
  return candidate.length >= 3 ? candidate : "member";
}

async function findOrCreateGoogleUser(
  store: GoogleAuthStore,
  claims: { sub: string; email: string; name?: string | null },
): Promise<UserRecord | "EMAIL_EXISTS"> {
  const existing = await store.findUserByGoogleSubject(claims.sub);
  if (existing) return existing;
  if (await store.findUserByEmail(claims.email)) return "EMAIL_EXISTS";

  const base = usernameBase(claims.email);
  const displayName = claims.name?.trim().replace(/\s+/g, " ").slice(0, 80) || base;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const username = `${base}_${randomBytes(3).toString("hex")}`;
    try {
      return await store.createGoogleAccount({
        username,
        email: claims.email,
        googleSubject: claims.sub,
        displayName,
      });
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P2002") throw error;
      const racedIdentity = await store.findUserByGoogleSubject(claims.sub);
      if (racedIdentity) return racedIdentity;
      if (await store.findUserByEmail(claims.email)) return "EMAIL_EXISTS";
    }
  }
  throw new Error("Could not allocate a username for the Google account.");
}

async function createSession(store: GoogleAuthStore, user: UserRecord, reply: FastifyReply, production: boolean): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = digest(token);
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000);
  await store.createSession({ userId: user.id, tokenHash, expiresAt });
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: SESSION_LIFETIME_DAYS * 24 * 60 * 60,
  });
}

function callbackQuery(request: FastifyRequest): Record<string, unknown> {
  return request.query && typeof request.query === "object" ? request.query as Record<string, unknown> : {};
}

export function registerGoogleAuthRoutes(app: FastifyInstance, options: GoogleRouteOptions): void {
  const candidateConfig = options.config === undefined ? readGoogleOAuthConfiguration() : options.config;
  const config = options.production && candidateConfig && !candidateConfig.redirectUri.startsWith("https://")
    ? null
    : candidateConfig;
  const store = options.store;
  const clientFactory = options.clientFactory ?? makeClient;
  const enabled = Boolean(config && store);

  app.get("/api/auth/providers", async () => ({ google: enabled }));

  app.get("/api/auth/google", {
    config: { rateLimit: { max: 10, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    if (!config || !store) return redirectWithError(reply, options.webOrigin, "google_not_configured");

    try {
      const client = clientFactory(config);
      const [state, nonce, verifier] = [
        randomBytes(32).toString("base64url"),
        randomBytes(32).toString("base64url"),
        await client.generateCodeVerifierAsync(),
      ];
      await store.createOAuthLoginAttempt({
        stateHash: digest(state),
        nonce,
        codeVerifier: verifier.codeVerifier,
        expiresAt: new Date(Date.now() + GOOGLE_ATTEMPT_LIFETIME_MS),
      });
      setStateCookie(reply, state, options.production);
      const authorizationUrl = client.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        state,
        nonce,
        prompt: "select_account",
        code_challenge: verifier.codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
      });
      return reply.redirect(authorizationUrl);
    } catch {
      request.log.error({ operation: "google_oauth_start" }, "Google authorization could not start");
      return redirectWithError(reply, options.webOrigin, "google_failed");
    }
  });

  app.get("/api/auth/google/callback", {
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    if (!config || !store) return redirectWithError(reply, options.webOrigin, "google_not_configured");

    const query = callbackQuery(request);
    const state = typeof query.state === "string" ? query.state : "";
    const cookieState = request.cookies[GOOGLE_STATE_COOKIE] ?? "";
    clearStateCookie(reply, options.production);
    if (!sameSecret(state, cookieState)) return redirectWithError(reply, options.webOrigin, "google_failed");

    let attempt: OAuthLoginAttempt | null;
    try {
      attempt = await store.consumeOAuthLoginAttempt(digest(state), new Date());
    } catch {
      request.log.error({ operation: "google_state_consume" }, "Google authorization state could not be consumed");
      return redirectWithError(reply, options.webOrigin, "google_failed");
    }
    if (!attempt) return redirectWithError(reply, options.webOrigin, "google_failed");
    if (query.error === "access_denied") return redirectWithError(reply, options.webOrigin, "google_cancelled");
    const code = typeof query.code === "string" && query.code.length <= 2048 ? query.code : "";
    if (!code) return redirectWithError(reply, options.webOrigin, "google_failed");

    try {
      const client = clientFactory(config);
      const tokenResponse = await client.getToken({ code, codeVerifier: attempt.codeVerifier });
      const idToken = tokenResponse.tokens.id_token;
      if (!idToken) return redirectWithError(reply, options.webOrigin, "google_failed");
      const ticket = await client.verifyIdToken({ idToken, audience: config.clientId });
      const claims = ticket.getPayload();
      if (
        !claims ||
        typeof claims.sub !== "string" || claims.sub.length === 0 || claims.sub.length > 255 ||
        typeof claims.email !== "string" || claims.email.length > 254 || !EMAIL_PATTERN.test(claims.email) ||
        claims.email_verified !== true ||
        typeof claims.nonce !== "string" || !sameSecret(claims.nonce, attempt.nonce)
      ) {
        return redirectWithError(reply, options.webOrigin, "google_failed");
      }

      const user = await findOrCreateGoogleUser(store, {
        sub: claims.sub,
        email: claims.email.trim().toLowerCase(),
        name: claims.name,
      });
      if (user === "EMAIL_EXISTS") return redirectWithError(reply, options.webOrigin, "google_email_exists");
      await createSession(store, user, reply, options.production);
      return reply.redirect(new URL("/", options.webOrigin).toString());
    } catch {
      request.log.error({ operation: "google_oauth_callback" }, "Google authentication failed");
      return redirectWithError(reply, options.webOrigin, "google_failed");
    }
  });
}
