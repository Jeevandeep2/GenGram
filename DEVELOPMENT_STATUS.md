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
- PostgreSQL migration application and database-backed browser testing were not run: Docker/psql are unavailable and port 5432 is closed in this workspace. Apply migrations with `docker compose up -d postgres` and `npm run db:migrate` where Docker is available.
- No lint script is configured.

## Not implemented

Media binary upload/storage, messaging, communities, GemDrop, AI, and other advanced social features remain out of scope.
Story references are validated for scheme/type/metadata but are not downloaded, proxied, or content-scanned. HTTPS media references load in each viewer's browser; production should use a trusted storage/CDN integration and define a content/security policy.

## Recommended next step

Start PostgreSQL and apply all migrations, then manually verify authentication, social, and story flows with real database persistence. Add a configured media upload/storage provider and moderation/reporting workflow before enabling arbitrary user media in production.
