# Development status

Updated: 2026-12-03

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
- Reference-media foundation with a provider interface and validated `IMAGE`, `VIDEO`, and `AUDIO` metadata. No binary uploads or paid storage provider are enabled; story/post business logic stores references and safe metadata only.
- Stories with public/follower/private visibility, server-generated 24-hour expiry, active grouped story feed, authorized detail, deletion, unique viewer records, owner-only viewer analytics, allow-listed emoji reactions, and optional replies.
- Story replies and reactions create rows in the existing notification system; repeated reactions update the current reaction without repeatedly creating notifications.
- Story rail, reference-media composer, responsive viewer with previous/next/close, timed image progress, keyboard navigation, expiry handling, media error state, reply/reaction controls, and owner viewer list.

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
- `POST /api/stories`; `GET /api/stories`; `GET /api/stories/:storyId`; `DELETE /api/stories/:storyId`
- `POST /api/stories/:storyId/views`; `GET /api/stories/:storyId/views` (owner only)
- `PUT|DELETE /api/stories/:storyId/reaction`; `POST /api/stories/:storyId/replies`

## Story and media data model

- `MediaAsset`: owner, media kind, provider-neutral reference, optional dimensions/duration, and timestamps. The only enabled provider is the safe `reference` adapter; it does not upload, fetch, or copy media binaries.
- `Story`: author, media asset, caption, visibility, interaction settings, creation/update timestamps, and server-generated `expiresAt` (24 hours after creation).
- `StoryView`: viewer/story pair with a unique constraint and `viewedAt` timestamp.
- `StoryReaction`: one current allow-listed emoji per user/story.
- `StoryReply`: story reply text and timestamp; returned only in the story author's notification feed.
- `Notification` adds story/reply relations and `STORY_REACTION`/`STORY_REPLY` types while reusing the existing activity API.

The migration is `apps/api/prisma/migrations/20261203000100_stories_media/migration.sql`. Story queries filter `expiresAt > now` in the database; no scheduled cleanup is needed for expired stories to become inaccessible.

## Frontend story experience

- `/stories/new` renders the explicitly labeled reference-media composer.
- `/stories/:storyId` is the notification/deep-link story viewer route.
- `StoryRail` groups active stories by author at the top of the home feed. `StoryViewer` provides keyboard navigation, progress, expiry handling, owner analytics, and permitted reactions/replies.
- Reference load failures display an unavailable-media state. No fake upload control is present.

## Verification

- `npm run db:generate` — passed.
- Prisma schema validation — passed.
- Social-core migration added at `apps/api/prisma/migrations/20261202000300_social_core/migration.sql`; Prisma client generated and schema validation passed.
- Stories/media migration added at `apps/api/prisma/migrations/20261203000100_stories_media/migration.sql`; Prisma schema formatted, validated, and client generated.
- `npm run typecheck` — passed after social-core implementation.
- `npm test` — 49 tests passed (10 authentication, 10 profiles, 20 social-core, 9 stories/media).
- No frontend test runner is configured in the current web workspace; frontend behavior is covered by TypeScript/build verification for this batch.
- `npm run build` — passed for API and web.
- `npm audit` — 0 vulnerabilities after pinning Prisma's transitive `effect` dependency to patched 3.22.2 with an npm override and lockfile update; Prisma remains at 7.10.1.
- PostgreSQL migration application and database-backed browser testing remain unverified. Docker Desktop is installed, but its service cannot be accessed from this environment; the Docker daemon is unavailable and port 5432 is closed. Apply migrations with `docker compose up -d postgres` and `npm run db:migrate` once the Docker service is available.
- No lint script is configured.

## Not implemented

Media binary upload/storage, messaging, communities, GemDrop, AI, and other advanced social features remain out of scope.
Story references are validated for scheme/type/metadata but are not downloaded, proxied, or content-scanned. HTTPS media references load in each viewer's browser; production should use a trusted storage/CDN integration and define a content/security policy.

## Recommended next step

Start PostgreSQL and apply all migrations, then manually verify authentication, social, and story flows with real database persistence. Add a configured media upload/storage provider and moderation/reporting workflow before enabling arbitrary user media in production.

## End-to-end audit — 2026-12-03

### Authentication defect found and fixed

- Registration previously spread the validated object, including the plaintext `password`, into the Prisma user creation data. The running API returned HTTP 500 with Prisma's `Unknown argument password`; account creation never reached session creation.
- Registration now removes `password` before calling the persistence store and passes only username, email, and the derived `passwordHash`. The auth test store asserts the exact persisted key set so a plaintext field cannot silently return.
- This source-level defect is fixed. A real successful registration/login/refresh/logout flow is still not proven because the configured PostgreSQL endpoint is unavailable.
- `/api/auth/me` returns the expected 401 when no cookie is present. The frontend now distinguishes that expected signed-out response from other server errors, and shows logout failures in the authenticated shell.

### Runtime and route checks

- The project Vite server was already listening at `http://127.0.0.1:5173`; requests to its transformed `App.tsx`, `SocialWorkspace.tsx`, and the app mark matched this workspace. The repository API is running at `http://127.0.0.1:3001`.
- `GET /api/health` returned 200. Vite's `/api` proxy returned 401 for unauthenticated `/api/auth/me`, which is the expected signed-out result.
- Direct requests to `/`, `/profile`, `/users/sample`, `/posts/sample`, and `/stories/sample` returned the SPA HTML (200), so Vite history fallback is active.
- The supplied logo is now used in the auth and social headers and as the SVG favicon. The asset URL returned 200.
- A controlled Edge scenario navigated to the local app and completed its wait step. Its page DOM/accessibility/network details were not captured, and REA did not confirm browser cleanup; no claim of an interactive browser auth run is made.
- The root `npm run dev` command could not start a second Vite process because 5173 was occupied. A separate temporary preview on 5174 was started for HTTP checks and then stopped. Use the already-running 5173 URL for the local preview; align `WEB_ORIGIN` if choosing another port.

### Feature verification boundary

- Authentication, profile, follow/block, posts/feed, engagement, search/notifications, and stories/media each have passing route tests using an in-memory store. These verify validation and route behavior, not PostgreSQL persistence or the complete UI flows.
- Actual valid registration on the running API returned 500 before the fix due to the plaintext field in Prisma input. After the fix, the API was rebuilt; database-backed success remains blocked by unavailable PostgreSQL.
- Real profile edits, social graph changes, post/feed persistence, notifications, and story create/view/reaction/reply/expiry were not verified against PostgreSQL or end-to-end in the browser.
- Media remains reference-only. There are no binary uploads or configured storage provider; broken media references have an explicit UI error state.
- The UI has no browser test runner. No lint script is configured.

### Verification after the fix

- Prisma format, validation, and client generation passed.
- `npm test` — 49 passed, 0 failed; includes the new assertion excluding plaintext passwords from the persistence input.
- `npm run typecheck` — passed.
- `npm run build` — passed for API and web.
- `npm audit` — 0 vulnerabilities.
- API health and unauthenticated current-user checks passed. PostgreSQL-backed registration was not possible: Docker Desktop could not open its service from this environment, Docker reported no daemon, and port 5432 was closed.

### Current status

The app is suitable for a local UI preview, but database-backed account flows and feature persistence remain unverified. Open `http://127.0.0.1:5173/`. API health is at `http://127.0.0.1:3001/api/health`. Start Docker Desktop with permission to access its service, run `docker compose up -d postgres`, then `npm run db:migrate` before manually verifying registration, login, refresh persistence, logout, and the existing social/story flows.

## Google sign-in and local run recovery — 2026-12-03

- Added optional Google OpenID Connect sign-in alongside username/email and password authentication. The backend uses Google's OAuth 2.0 Node client, authorization code + PKCE, a short-lived one-use state record, a browser-bound HTTP-only SameSite cookie, a nonce, and server-side ID-token verification.
- Only `openid email profile` is requested. Google tokens are not persisted. The application session remains the existing opaque random HTTP-only cookie backed by a hashed session token in PostgreSQL. Google accounts store Google's subject identifier, a verified email, a generated username, a profile, and a null password hash.
- Existing password accounts are not silently linked by matching email. Google sign-in returns a safe message for that case; account linking is a future feature.
- The login and registration views both show a text-only Google sign-in option. It is disabled until `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` are configured. `.env.example` documents the values; the ignored local `.env` has not been changed and no credentials were added.
- Migration `20261203000200_google_auth` makes password hashes nullable for Google-only accounts, adds a unique Google subject, and creates expiring one-use OAuth state records. Do not run `prisma migrate reset`; deploy the additive migration with the normal migration command when PostgreSQL is available.
- Fastify request logs now omit query strings so callback authorization codes and state values are not logged. OAuth failures log only a safe operation label, never token-exchange errors or token payloads.
- Verification: Prisma format, validation, and client generation passed. `npm run typecheck` passed. `npm test` passed (54 tests, including mocked Google authorization, PKCE/state/nonce handling, safe session creation, state mismatch rejection, and no implicit account linking). `npm run build` passed for API and web. `npm audit` reported 0 vulnerabilities.
- Live Google provider verification is not possible until the project owner configures a Google OAuth web client and authorized redirect URI. Do not put the client secret in the repository.
- PostgreSQL remains blocked from this environment: Docker Desktop's service is stopped and could not be accessed, and port 5432 has no listener. No database-backed migration, registration, or social flow is claimed as verified.

### Free hosted PostgreSQL preview setup

- The local registration error is expected while the API cannot reach PostgreSQL. A successful `/api/health` response checks the API process only; it does not prove that the database is reachable.
- The API process previously serving port 3001 did not expose `/api/auth/providers`, which identifies it as an older process that must be restarted after database setup.
- Prisma migration configuration now accepts `DIRECT_URL` for a provider's direct connection while the running API continues to use `DATABASE_URL`. For Neon, use the pooled connection for `DATABASE_URL` and direct connection for `DIRECT_URL`; for local PostgreSQL, leave `DIRECT_URL` blank.
- Neon free-tier PostgreSQL is a provider-compatible option and requires a user-owned project and credentials. Those credentials must be entered into the ignored local `.env`; no database credentials are committed or requested in chat.
- Still pending: create/configure the hosted project, apply migrations, restart the current API, and verify registration plus login against the database.

### Local integration verification — 2026-12-03

- The complete pasted integration request available in the attachment ends partway through the post-verification checklist. The checks below cover its complete visible requirements and all locally available checks.
- Docker Desktop and its CLI are installed, but the Docker service is stopped. Starting the Desktop UI did not make the Docker engine available; its named-pipe request was denied. No listener is present on PostgreSQL port 5432.
- The API now runs the current built GenGram server on port 3001. `/api/health` returns 200 and `/api/auth/providers` returns `{"google":false}`. This confirms route/runtime availability only, not database connectivity.
- Prisma client generation, Prisma schema validation, typecheck, production build, and all 54 API tests passed. The API tests use an in-memory test store and do not prove real database persistence.
- `prisma migrate status` could not inspect the database because no local PostgreSQL listener exists. No migrations were applied, no database was reset, and no test account was created.
- Real account registration/login, session persistence, profiles, social graph, posts, feed, and notifications remain unverified until a reachable PostgreSQL database is configured and migrations are applied. Google sign-in is `NOT VERIFIED — OAuth credentials not configured`.

### Neon acceptance attempt — 2026-12-03

- **PASS** — Secure environment inspection found `DATABASE_URL` present, but its host is local. `DIRECT_URL` is absent. No environment values were printed. Google OAuth settings are incomplete. This does not match the supplied note that Neon URLs were saved.
- **BLOCKED** — `npm run db:migrate` was attempted non-destructively and failed because the configured local PostgreSQL endpoint is unavailable. No migrations were applied and no data was reset or dropped.
- **PASS** — The latest built API is running at `http://127.0.0.1:3001`; health returns 200, provider config returns Google disabled, and unauthenticated `/api/auth/me` returns the expected 401. The frontend at `http://127.0.0.1:5173/` returns 200.
- **NOT VERIFIED** — Real browser registration/login and authenticated social workflows could not be run. No test account was created. Google Sign-In is not verified because OAuth credentials are not configured.
- **PARTIAL** — Prisma generation and validation passed; all 54 API tests passed (in-memory stores only); typecheck and production build passed; `npm audit` found 0 vulnerabilities. These results do not substitute for a real PostgreSQL/browser acceptance test.

### Local recovery and demo

1. Start Docker Desktop from the Windows Start menu and wait for its engine to report running.
2. From the repository root, run `docker compose up -d postgres`, then confirm the service with `docker compose ps`.
3. Copy `.env.example` to `.env`; set a local `POSTGRES_PASSWORD` and the matching password in `DATABASE_URL`. Keep `.env` untracked.
4. Run `npm run db:generate`, then `npm run db:migrate`, then `npm run dev`.
5. Open `http://127.0.0.1:5173/`, register two accounts, refresh, sign out and back in, then use search/follow, post, like, comment, save, notifications, and story interactions as described in README's local demo sequence.
6. To enable Google sign-in, create a Google OAuth Web application client, authorize `http://127.0.0.1:3001/api/auth/google/callback`, and put the client ID, client secret, and exact redirect URI in `.env`. Restart `npm run dev`; the Google option becomes enabled when the API confirms the complete configuration.

### Read-only homepage preview — 2026-12-03

- Added `/preview` as a no-login, read-only homepage showcase with clearly labeled sample accounts and posts. Sample interactions are disabled; this does not create an authenticated session or imply data was saved.
- Added a direct preview link to the sign-in page and documented the route in README.
- Typecheck and production build passed. Vite serves `/` and the preview component with HTTP 200. Opened the preview at `http://127.0.0.1:5173/preview`.
- Real sign-in remains blocked until a valid hosted PostgreSQL connection is saved in `.env` and migrations are applied.
