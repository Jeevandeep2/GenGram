# Development status

Updated: 2026-12-02

## Completed

- React/Vite frontend and Fastify API foundation.
- PostgreSQL/Prisma schema and migrations for users, sessions, and profiles.
- Account registration and sign-in with normalized usernames, validation, duplicate prevention, and scrypt password hashes.
- Seven-day server-side sessions using random opaque cookie tokens; only SHA-256 token digests are persisted.
- Logout revokes the server-side session; the current-user endpoint returns safe account fields.
- Reusable `requireAuth` Fastify pre-handler for future protected routes.
- Separate one-to-one profile data: display name, bio, avatar URL, website, location, and timestamps. Username remains the unique account handle.
- Public profile lookup, authenticated profile retrieval, and authenticated profile editing.
- Responsive profile, edit profile, public profile, loading, empty, and error states using original GenGram design.
- Avatar URL reference validation; binary uploads are not enabled, leaving room for later managed media storage.
- Rate limits on account and profile writes, HTTP-only/SameSite cookies, production Secure cookies, and Origin checks on state-changing requests.

## API endpoints

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/users/:username`
- `GET /api/me/profile`, `PATCH /api/me/profile`

## Verification

- `npm run db:generate` — passed.
- Prisma schema validation — passed.
- `npm run typecheck` — passed.
- `npm test` — 20 tests passed (10 auth, 10 profile).
- `npm run build` — passed.
- `npm audit` — 0 vulnerabilities reported.
- PostgreSQL migration application and database-backed browser testing were not run: Docker and `psql` are unavailable and port 5432 is closed in this workspace. Use `docker compose up -d postgres` followed by `npm run db:migrate` in an environment with Docker.
- No lint script is configured.

## Not implemented

Follow/followers, posts, feed, likes, comments, messaging, stories, communities, GemDrop, AI, and other social features remain out of scope.

## Recommended next step

Start PostgreSQL, apply both migrations, and manually verify signup, profile edit, public profile lookup, username change, and sign-in with the changed handle. Then implement follow/unfollow as the next social-graph feature.
