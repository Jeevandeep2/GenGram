# GenGram MVP architecture and implementation plan

## 1. Evidence boundary

This plan uses [PUBLIC_INSTAGRAM_HOME_RE_NOTES.md](./PUBLIC_INSTAGRAM_HOME_RE_NOTES.md) only for general product lessons. The REA capture confirmed that a public entry page can present a clear sign-in gate, labeled form controls, a disabled submit control while required fields are empty, and semantic page regions. It did **not** expose an authenticated feed, posts, feed navigation, or post interactions. Instagram's feed behavior and data model are therefore not treated as evidence here.

Everything below under “GenGram decisions” is an original product and engineering proposal. GenGram will use its own name, visual system, copy, assets, product flows, and API. It will not call Instagram endpoints or reuse Instagram code or assets.

## 2. MVP assumptions

- GenGram is a responsive web application with email-and-password authentication.
- Profiles and posts are public to signed-in users in the MVP. Private profiles and granular audience settings are out of scope.
- The home feed is chronological and contains posts from the signed-in user's followed accounts, plus the user's own posts.
- Posts support one image and optional caption in the first release. Video, carousels, direct messages, stories, and recommendations are out of scope.
- Like state is unique per user and post. Comments are text-only. Following is a one-way relationship.
- Notification types in scope: new follower, like, and comment.
- All list APIs use cursor pagination. All mutation endpoints enforce authentication and resource ownership.

These are GenGram decisions to validate with product stakeholders before implementation.

## 3. Feature specifications

### 3.1 Authentication

- **UI components:** Welcome/sign-in page, registration form, email and password inputs, password visibility toggle, submit button, inline validation, sign-out menu action.
- **User action:** Register, sign in, restore the current session on load, or sign out.
- **Frontend state:** Controlled form values, validation errors, submission status, current user/session query. Keep session credentials out of local storage; rely on secure cookies.
- **Backend operation:** Validate input, normalize email, hash passwords with a modern password-hashing algorithm, create a user and session, rotate/expire sessions, and invalidate on logout. Apply rate limits to authentication endpoints.
- **Database data:** `users` (unique normalized email, password hash, handle, timestamps); `sessions` (user ID, hashed refresh/session token, expiry, revocation, created time).
- **API endpoints:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/refresh`, `GET /api/v1/me`.
- **Success/error states:** Success redirects to onboarding or feed and shows the signed-in identity. Errors distinguish invalid fields, duplicate email/handle, invalid credentials, expired session, rate limit, and service failure. Never reveal whether a password was correct for a particular account beyond a generic login error.

### 3.2 User profiles

- **UI components:** Profile header with avatar, handle, display name, bio, post/follower/following counts; own-profile edit form; profile post grid/list; follow action on another user's profile.
- **User action:** View a profile, edit the current user's profile, or navigate from a post/search result to its author.
- **Frontend state:** Profile query keyed by user ID/handle; edit form draft; save pending/error/success state; invalidate profile and related feed caches after edits.
- **Backend operation:** Read public profile and post summary; update only the authenticated user's editable fields; validate handle uniqueness and field lengths.
- **Database data:** `users` plus `media_assets` for avatar; profile fields and timestamps. Counts may be computed from relationship/post tables initially.
- **API endpoints:** `GET /api/v1/users/:handle`, `PATCH /api/v1/me/profile`, `POST /api/v1/media/upload-intents` for avatar upload.
- **Success/error states:** Show profile skeleton then content; show a first-post prompt for an empty profile; show edit confirmation on save. Handle not found, unavailable image, conflicting handle, validation error, and retryable service failure.

### 3.3 Home feed

- **UI components:** Responsive app header/navigation, feed column, post cards, author links, post media, caption, timestamp, like/comment actions, comment preview, and loading/empty/error states. Use an original GenGram visual design.
- **User action:** Open the feed, scroll for more posts, open a profile/post, or use post actions.
- **Frontend state:** Cursor-paginated feed query; loading-more flag; post list keyed by stable post ID; per-post action state reconciled with server responses; scroll position can remain route-local.
- **Backend operation:** Return newest posts by the current user and followed accounts, ordered by `(created_at DESC, id DESC)`, with a stable opaque cursor. Include author summary and viewer-specific `liked_by_me` state.
- **Database data:** `posts`, `follows`, `likes`, `comments`, `users`, and `media_assets`. Index feed lookup by author and time; add supporting indexes for follows and post IDs.
- **API endpoints:** `GET /api/v1/feed?cursor=...&limit=20`.
- **Success/error states:** Render posts; append the next page without duplicates; show an empty-feed prompt with user search/onboarding; show retry on network/server errors; handle expired auth by returning to sign-in.

### 3.4 Create post

- **UI components:** Composer route or dialog, image picker/drop area, image preview, caption field, upload progress, publish button, cancel action.
- **User action:** Select one image, enter an optional caption, publish, or cancel.
- **Frontend state:** Local file and preview URL; caption draft; upload/publish progress; prevent duplicate submission; clear preview resources when dismissed.
- **Backend operation:** Issue a short-lived upload intent, validate uploaded media type/size, store the media object, then create a post referencing it. Verify that the authenticated user owns the upload intent.
- **Database data:** `media_assets` (owner, storage key, MIME type, dimensions, byte size, processing status); `posts` (author, caption, media ID, created time).
- **API endpoints:** `POST /api/v1/media/upload-intents`, client upload to the returned signed storage URL, then `POST /api/v1/posts` with `media_id` and `caption`. Also `GET /api/v1/posts/:postId` for route navigation if needed.
- **Success/error states:** Show upload progress and a published confirmation; insert the created post into the feed cache. Handle unsupported type/size, upload interruption, expired upload intent, publish validation, and retryable server failure without losing the caption draft.

### 3.5 Like / unlike

- **UI components:** Accessible like button with distinct pressed state, icon and text/accessible name, plus count.
- **User action:** Toggle like state for one post.
- **Frontend state:** Optimistically toggle `liked_by_me` and adjust count once; disable duplicate in-flight toggles or serialize them; restore previous state if mutation fails.
- **Backend operation:** Idempotently insert or remove the unique `(user_id, post_id)` relationship; update or derive count consistently; return canonical state and count.
- **Database data:** `likes` with unique constraint `(user_id, post_id)`, post/user foreign keys, and creation time.
- **API endpoints:** `PUT /api/v1/posts/:postId/like`, `DELETE /api/v1/posts/:postId/like`.
- **Success/error states:** Keep the optimistic state when confirmed. On failure, revert and show a concise retry message. Handle deleted post, expired auth, and repeated requests safely.

### 3.6 Comments

- **UI components:** Comment list, comment count/link, text composer, submit button, per-comment author/time, and owner-only delete control.
- **User action:** Read paginated comments, add a comment, or delete the user's own comment.
- **Frontend state:** Paginated comments query; draft text; submission status; optimistic insert keyed by a temporary ID then reconcile; invalidate post comment count after mutation.
- **Backend operation:** List comments in stable chronological order; validate length and post visibility; create comment and notification transactionally; permit deletion only to the comment author (and optionally post owner by policy).
- **Database data:** `comments` (post, author, body, created/updated time, deleted marker or hard deletion); `notifications` for the post author.
- **API endpoints:** `GET /api/v1/posts/:postId/comments?cursor=...`, `POST /api/v1/posts/:postId/comments`, `DELETE /api/v1/comments/:commentId`.
- **Success/error states:** Append the confirmed comment and update count. Preserve draft on error. Handle empty/too-long text, removed post, auth expiry, rate limit, and retryable failure.

### 3.7 Follow / unfollow

- **UI components:** Follow/unfollow button on profiles and search results, follower/following counts, and relationship state.
- **User action:** Follow or unfollow another user; disallow following self.
- **Frontend state:** Optimistically update button and count, then reconcile; invalidate profile, feed, and relationship-list queries as needed.
- **Backend operation:** Idempotently create/delete directed follow relationship; create a new-follower notification on a newly created edge; reject self-follow.
- **Database data:** `follows` with unique `(follower_id, followed_id)`, timestamps, and indexes in both lookup directions; `notifications`.
- **API endpoints:** `PUT /api/v1/users/:userId/follow`, `DELETE /api/v1/users/:userId/follow`.
- **Success/error states:** Button changes to “Following”/“Follow” and counts update. On failure, restore prior state. Handle missing user, self-follow, repeated request, and auth expiry.

### 3.8 Search users

- **UI components:** Search input, clear action, debounced result list with avatar/handle/display name, loading, empty, and error states.
- **User action:** Search by handle or display name and open a result profile.
- **Frontend state:** Query text; debounce timer; cancel stale requests; cache results by normalized query; preserve keyboard navigation and focus.
- **Backend operation:** Search public profile fields with bounded result size and safe parameterized queries. Apply rate limits and return stable cursors if the result set is paginated.
- **Database data:** `users`; indexes for normalized handles and a suitable display-name search strategy. Do not expose email or sensitive fields in search responses.
- **API endpoints:** `GET /api/v1/users?q=...&cursor=...&limit=20`.
- **Success/error states:** Show matching users; show a no-results state; ignore stale responses; show retry for server/network errors and rate-limit guidance when applicable.

### 3.9 Notifications

- **UI components:** Notification inbox/page, unread badge, notification rows with actor and event summary, destination link, and mark-read control.
- **User action:** Open notifications, navigate to the related profile/post, mark one read, or mark all read.
- **Frontend state:** Cursor-paginated list, unread count, pending read mutations; optimistic read state reconciled from server.
- **Backend operation:** Create notification records when a follow, like, or comment is committed; list recipient's records; mark read only for the recipient. Use an in-process/outbox boundary so notification creation follows the source mutation reliably.
- **Database data:** `notifications` (recipient, actor, type, target post/comment/follow, created time, read time); foreign keys and indexes by recipient and creation time.
- **API endpoints:** `GET /api/v1/notifications?cursor=...`, `PATCH /api/v1/notifications/:notificationId` with `read_at`, `POST /api/v1/notifications/read-all`.
- **Success/error states:** Show unread badge and inbox rows; update unread count on read; show empty state; revert optimistic changes on failure; handle deleted targets and expired auth gracefully.

### 3.10 Responsive web UI

- **UI components:** Shared responsive header/navigation, content container, feed/profile layouts, dialogs/drawers, forms, and reusable skeleton/empty/error states. Use semantic landmarks, visible focus, keyboard access, and accessible names.
- **User action:** Navigate, scroll, submit, and activate controls across narrow and wide viewports using pointer, keyboard, and touch.
- **Frontend state:** Route/query state remains the same across breakpoints; only presentation and navigation affordances adapt. Preserve focus when dialogs open/close and avoid duplicating server state per viewport.
- **Backend operation:** None specific to responsiveness; the same authenticated APIs serve all viewports. Ensure pagination/media endpoints are efficient on mobile networks.
- **Database data:** None specific to responsive layout; underlying feature tables are unchanged.
- **API endpoint:** No responsive-specific endpoint. Use the feature endpoints above.
- **Success/error states:** Layout reflows without horizontal overflow; touch targets and focus states remain usable. Test loading, empty, error, and authenticated states at small, medium, and wide viewports.

## 4. Recommended technology stack

- **Frontend:** React + TypeScript + Vite; React Router for routes; TanStack Query for server state/cache; React Hook Form + Zod for forms and runtime validation; CSS Modules or a small token-based CSS system for an original visual language.
- **Backend:** Node.js + TypeScript + Fastify in a modular monolith; Zod validation at API boundaries; OpenAPI generation from route schemas.
- **Database:** PostgreSQL as the source of truth; Prisma ORM and checked-in migrations. Use SQL constraints for uniqueness/ownership invariants, not only application checks.
- **Media:** S3-compatible object storage for uploaded images, private upload-intent records, short-lived signed upload URLs, and a basic image validation/thumbnail pipeline.
- **Authentication:** Opaque server-managed sessions in `HttpOnly`, `Secure`, `SameSite` cookies; store only hashed session tokens; add CSRF protection for state-changing cookie-authenticated requests. Never persist passwords or long-lived tokens in browser storage.
- **Operations:** Docker Compose for local PostgreSQL and an S3-compatible development service; structured logs and request IDs. Add Redis, queues, websockets, and a search service only when measured needs justify them.

## 5. Project folder structure

```text
GenGram/
  apps/
    web/
      src/
        app/                 # router, providers, app shell
        components/          # accessible shared UI primitives
        features/
          auth/
          profiles/
          feed/
          posts/
          comments/
          follows/
          search/
          notifications/
        lib/                 # API client, query client, utilities
        styles/              # tokens, reset, responsive rules
    api/
      src/
        modules/
          auth/
          users/
          media/
          posts/
          feed/
          likes/
          comments/
          follows/
          search/
          notifications/
        plugins/             # DB, auth, rate limits, logging
        common/              # errors, validation, pagination
  packages/
    contracts/               # shared request/response schemas and types
    db/
      prisma/                # schema and migrations
      src/                   # DB client and seed helpers
  infra/
    docker-compose.yml
  docs/
    architecture/            # decisions, API and data diagrams
  package.json
  pnpm-workspace.yaml
  tsconfig.base.json
```

Keep feature-specific UI, API hooks, and types close to the feature. Put only stable shared primitives/contracts in shared packages.

## 6. Core data model

- `User`: `id`, normalized unique `email`, `password_hash`, unique normalized `handle`, `display_name`, `bio`, optional avatar media ID, `created_at`, `updated_at`.
- `Session`: `id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `created_at`.
- `MediaAsset`: `id`, `owner_id`, `storage_key`, `mime_type`, `byte_size`, dimensions, processing status, `created_at`.
- `Post`: `id`, `author_id`, optional caption, `media_id`, `created_at`, `updated_at`, optional `deleted_at`.
- `Follow`: `follower_id`, `followed_id`, `created_at`; unique pair and no self-follow.
- `Like`: `user_id`, `post_id`, `created_at`; unique pair.
- `Comment`: `id`, `post_id`, `author_id`, body, timestamps, optional `deleted_at`.
- `Notification`: `id`, `recipient_id`, `actor_id`, type, related entity IDs, `created_at`, optional `read_at`.

Use foreign keys, bounded text fields, unique constraints, and indexes for feed ordering, follower lookups, post comments, and recipient notification pages. Counts can be queried/aggregated for the MVP; denormalized counters should be added only if measured performance requires them.

## 7. MVP implementation order

1. **Project foundation:** Workspace, TypeScript, local services, environment handling, formatting/lint rules, API error envelope, request IDs, shared contracts, and database migrations.
2. **Authentication and app shell:** Register/login/logout/session restore; accessible entry screens; protected route handling; responsive shell and navigation.
3. **Profiles and user search:** Profile read/edit, avatar upload, search result pages, follow/unfollow. These unlock feed population and onboarding.
4. **Media and post creation:** Upload intent, image validation/storage, composer, create post, own-profile listing.
5. **Home feed:** Cursor-paginated chronological feed from followed users and self; loading, empty, retry, and duplicate prevention.
6. **Likes and comments:** Idempotent mutations, optimistic frontend updates with rollback, comments paging and ownership rules.
7. **Notifications:** Persist follow/like/comment events, inbox paging, unread state and counts.
8. **Hardening and launch readiness:** Responsive and keyboard/accessibility pass; API authorization review; upload limits; rate limits; error/empty-state review; migration/backup plan; basic logs and operational health checks.

## 8. MVP acceptance criteria

- A new user can register, sign in, sign out, and restore a valid session after refresh.
- A user can edit a profile, upload an avatar, search for another user, and follow/unfollow them.
- A user can publish one image with an optional caption and see it in their profile and chronological feed.
- A user can like/unlike and comment; UI updates reconcile with persisted server state and recover from failures.
- Follow, like, and comment actions create recipient-visible notifications with read state.
- Feed, profile, search, and notification lists paginate without duplicates or skipped items.
- Core flows work at narrow and wide viewport sizes and with keyboard navigation; all buttons and inputs have accessible names and states.
- No Instagram assets, brand marks, copied code, or private APIs appear in GenGram.
