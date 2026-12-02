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
- Responsive profile, edit profile, public profile, feed, post, search, saved-post, connection-list, and activity interfaces with loading, empty, and error states using original GenGram design.
- Avatar URL reference validation; post media accepts only safe app-managed `/media/...` references. Binary uploads/storage are not enabled.
- Follow/unfollow, block/unblock, chronological cursor feed, post creation/edit/delete, like/unlike, comments/replies, save/unsave, user search, and read/unread notifications.
- Blocking removes mutual follow edges and hides blocked relationships/content from relevant social operations.
- Rate limits on account, profile, follow/block, post creation, search, and comment writes; HTTP-only/SameSite cookies, production Secure cookies, and Origin checks on state-changing requests.
- Reusable authenticated social routes continue using the existing session middleware. Responses expose public profile data only, never password/session data.

## API endpoints

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/users/:username`
- `GET /api/me/profile`, `PATCH /api/me/profile`
- `GET|POST|DELETE /api/users/:username/follow`; `GET /api/users/:username/followers|following`
- `POST|DELETE /api/users/:username/block`; `GET /api/me/blocks`
- `GET /api/search/users`
- `POST /api/posts`; `GET /api/feed`; `GET|PATCH|DELETE /api/posts/:postId`; `GET /api/users/:username/posts`
- `PUT|DELETE /api/posts/:postId/reaction`; `GET|POST /api/posts/:postId/comments`; `DELETE /api/comments/:commentId`
- `PUT|DELETE /api/posts/:postId/save`; `GET /api/me/saved`
- `GET /api/notifications`; `PATCH /api/notifications/:id/read`; `PATCH /api/notifications/read-all`

## Verification

- `npm run db:generate` — passed.
- Prisma schema validation — passed.
- Social-core migration added at `apps/api/prisma/migrations/20261202000300_social_core/migration.sql`; Prisma client generated and schema validation passed.
- `npm run typecheck` — passed after social-core implementation.
- `npm test` — 40 tests passed (10 authentication, 10 profiles, 20 social-core route tests).
- `npm run build` — passed for API and web.
- `npm audit` — clean on the final registry check (0 vulnerabilities). An earlier registry response showed a transient Prisma transitive advisory; the subsequent audit reported no affected packages.
- PostgreSQL migration application and database-backed browser testing were not run: Docker/psql are unavailable and port 5432 is closed in this workspace. Apply migrations with `docker compose up -d postgres` and `npm run db:migrate` where Docker is available.
- No lint script is configured.

## Not implemented

Media binary upload/storage, messaging, stories, communities, GemDrop, AI, and other advanced social features remain out of scope.

## Recommended next step

Start PostgreSQL, apply all migrations, then manually verify the authenticated social flows and confirm media storage before enabling media references in production. Next, consider an upload/storage service and a moderation/reporting workflow before expanding content features.
