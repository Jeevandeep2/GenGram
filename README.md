# GenGram

GenGram is an original social platform for connecting, sharing, messaging, and building communities. It is being implemented incrementally; the current vertical slice includes account authentication and public/editable user profiles. Social graph and content features are not implemented yet.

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

Create an account, complete the profile editor, visit its public profile view, then sign out and back in. The browser stores only the server-issued HTTP-only cookie; it does not store an auth token in local storage.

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

## Project structure

- `apps/web` — React, TypeScript, and Vite account/profile UI.
- `apps/api` — Fastify routes, authentication/profile logic, Prisma schema and migrations.
- `compose.yaml` — local PostgreSQL service for development.
- `DEVELOPMENT_STATUS.md` — current implementation scope and next step.
