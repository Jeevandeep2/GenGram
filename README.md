# GenGram

![GenGram app mark](apps/web/public/gengram-mark.svg)

GenGram is an original social platform for connecting and sharing. The current MVP includes account authentication, editable profiles, follow/block controls, posts and a chronological home feed, reactions, comments/replies, saved posts, user search, notifications, and 24-hour stories.

## Requirements

- Node.js 20.19+ (or 22.12+); Node.js 24 is recommended.
- npm 10+.
- Docker Desktop (or another Docker Compose provider) for the local PostgreSQL service.

## Setup

From the repository root in PowerShell:

```powershell
npm install
Copy-Item .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate
```

The Compose service is for local development only. Before starting it, replace `POSTGRES_PASSWORD` and the matching password in `DATABASE_URL` in `.env`. `.env` is ignored by Git. Set a unique database password and `WEB_ORIGIN` in deployed environments.

## Run locally

```powershell
npm run dev
```

- Web app: <http://127.0.0.1:5173>
- API health: <http://127.0.0.1:3001/api/health>
- Public profile route: `http://127.0.0.1:5173/users/:username`

Create an account, edit your profile, search for another user, follow them, and create posts or stories. Feed entries come from your account and followed accounts. Post media references use app-managed `/media/...` paths. Stories accept an HTTPS URL or app-managed reference; both are metadata references, not uploads. No media upload/storage provider is configured.

## Account and profile API

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Validate and create an account, then start a session |
| `POST` | `/api/auth/login` | Verify credentials and start a session |
| `POST` | `/api/auth/logout` | Revoke the session and clear the cookie |
| `GET` | `/api/auth/me` | Return the current user's safe account fields |
| `GET` | `/api/me/profile` | Return the signed-in user's profile |
| `PATCH` | `/api/me/profile` | Update the signed-in user's profile |
| `GET` | `/api/users/:username` | Return a public profile |
| `GET`, `POST`, `DELETE` | `/api/users/:username/follow` | Read follow state, follow, or unfollow |
| `GET` | `/api/users/:username/followers` | Cursor-paginated follower list |
| `GET` | `/api/users/:username/following` | Cursor-paginated following list |
| `POST`, `DELETE` | `/api/users/:username/block` | Block or unblock an account |
| `GET` | `/api/me/blocks` | List accounts blocked by the current user |
| `GET` | `/api/search/users?q=...` | Search users by username/display name |
| `POST` | `/api/posts` | Create a text post or reference app-managed media |
| `GET` | `/api/feed` | Cursor-paginated chronological feed |
| `GET`, `PATCH`, `DELETE` | `/api/posts/:postId` | Read, edit, or delete a post |
| `GET` | `/api/users/:username/posts` | Cursor-paginated profile posts |
| `PUT`, `DELETE` | `/api/posts/:postId/reaction` | Like or unlike a post |
| `GET`, `POST` | `/api/posts/:postId/comments` | Read comments or add a comment/reply |
| `DELETE` | `/api/comments/:commentId` | Delete your comment |
| `PUT`, `DELETE` | `/api/posts/:postId/save` | Save or unsave a post |
| `GET` | `/api/me/saved` | List saved posts |
| `GET` | `/api/notifications` | Cursor-paginated activity and unread count |
| `PATCH` | `/api/notifications/:id/read`, `/api/notifications/read-all` | Mark activity read |
| `POST` | `/api/stories` | Create a story with a validated media reference; expiry is set by the server |
| `GET` | `/api/stories` | List active, visible stories grouped by author |
| `GET`, `DELETE` | `/api/stories/:storyId` | Read an authorized active story or delete your own |
| `POST` | `/api/stories/:storyId/views` | Record the signed-in viewer once |
| `GET` | `/api/stories/:storyId/views` | Owner-only active story viewer list |
| `PUT`, `DELETE` | `/api/stories/:storyId/reaction` | Add/update or remove an allowed emoji reaction |
| `POST` | `/api/stories/:storyId/replies` | Send a story reply when the author allows replies |

Passwords are hashed with Node.js `scrypt`. Session tokens are random, stored only as SHA-256 digests in PostgreSQL, and delivered in an HTTP-only, SameSite cookie. The cookie is Secure in production. State-changing requests with an Origin header are checked against `WEB_ORIGIN`; login, registration, and profile writes are rate limited.

Profile handles are normalized to lowercase and are unique. Public profile responses omit email, account IDs, password hashes, and session data. Avatar images are referenced by HTTPS URL (or local development HTTP URL); image uploads and storage are not part of this release.

## Validate changes

```powershell
npm run typecheck
npm test
npm run build
npm audit
```

The API tests use an in-memory store to exercise route behavior and security responses. Apply the PostgreSQL migrations in a local environment with `npm run db:migrate`. There is no lint script configured yet.

If port 5173 is already occupied, stop the existing web server or set `WEB_PORT` in `.env` to an available port. Keep `WEB_ORIGIN` aligned with the browser origin because the API validates it on writes.

Stories expire after 24 hours according to server timestamps and database queries; no worker is needed for access control. The story composer is explicitly a reference-media development flow, not a file uploader. `MediaAsset` metadata is provider-neutral and can later be connected to a local or object-storage implementation.

## Project structure

- `apps/web` — React, TypeScript, and Vite authentication, profile, and social UI.
- `apps/api` — Fastify authentication, profile, and social routes; Prisma schema and migrations.
- `compose.yaml` — local PostgreSQL service for development.
- `DEVELOPMENT_STATUS.md` — current implementation scope and next step.
