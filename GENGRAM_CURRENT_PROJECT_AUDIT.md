# GemGram current project audit

**Audit date:** 2026-12-02  
**Workspace:** `C:\Users\jeeva\OneDrive\myProjects\GenGram`  
**Scope:** Read-only inspection of the current workspace and comparison with [GENGRAM_MASTER_FEATURE_SPEC.md](./GENGRAM_MASTER_FEATURE_SPEC.md). This audit file is the only new project file created for this request. No existing files were modified or deleted; no application code was written; no dependencies were installed.

## Executive summary

The workspace currently contains planning and research documents only. There is no frontend, backend, package manifest, dependency lockfile, database schema/migration, runtime configuration, or test suite. Therefore **none of the GemGram product features are implemented**.

The master spec is a strong product brief, and the earlier [GENGRAM_MVP_IMPLEMENTATION_PLAN.md](./GENGRAM_MVP_IMPLEMENTATION_PLAN.md) has useful stack and endpoint recommendations. Before the first implementation, reconcile the docs: make the master spec authoritative, settle the named stack and unresolved product decisions, and establish version control. The first implementation should be authentication/session foundation, as specified in the master plan.

## 1. Current folder structure

```text
GenGram/
  .dist/                              # present, empty in the inspected tree
  PUBLIC_INSTAGRAM_HOME_RE_NOTES.md   # prior public-surface REA notes
  GENGRAM_MVP_IMPLEMENTATION_PLAN.md  # earlier MVP architecture proposal
  GENGRAM_MASTER_FEATURE_SPEC.md     # current product/architecture spec
```

`rg --files --hidden` found only the three Markdown files above. Recursive directory inspection found only `.dist`, with no files beneath it. No `apps/`, `packages/`, `src/`, `infra/`, `docs/`, `tests/`, or database migration directories exist.

## 2. Existing files

| File | Approx. size | Current role | Reuse assessment |
|---|---:|---|---|
| [PUBLIC_INSTAGRAM_HOME_RE_NOTES.md](./PUBLIC_INSTAGRAM_HOME_RE_NOTES.md) | 9.8 KB | Evidence record for the unauthenticated Instagram root capture; documents the limits of what was observed. | Reuse as research context. Keep its “unknown” boundary intact; it is not an authenticated feed specification. |
| [GENGRAM_MVP_IMPLEMENTATION_PLAN.md](./GENGRAM_MVP_IMPLEMENTATION_PLAN.md) | 19.1 KB | Earlier proposed MVP, per-feature UI/state/API notes, stack, model, folders, roadmap. | Reuse selected technical choices and core feature detail, but treat it as subordinate to the master spec and reconcile scope/naming first. |
| [GENGRAM_MASTER_FEATURE_SPEC.md](./GENGRAM_MASTER_FEATURE_SPEC.md) | 77.1 KB | Product source of truth: Instagram baseline evidence boundary, 30 GemGram concepts, architecture map, roadmap, data/API proposals. | Primary product requirements source. Refine decisions here before implementation; do not infer implementation from proposed sections. |

No `README.md`, `AGENTS.md`, `package.json`, lockfile, source file, test file, schema, migration, environment example, or deployment definition was found.

## 3. Existing frontend/backend code

- **Frontend:** None found. No HTML/JS/TS/CSS source, Vite/React app, route definitions, components, or frontend build configuration.
- **Backend:** None found. No server entrypoint, route/controller/service, API schema, auth/session implementation, or background worker.
- **Shared contracts:** None found. The API paths in the Markdown plans are proposals only.
- **Runtime behavior:** None available to launch or inspect. No application code exists in this workspace.

## 4. Existing dependencies

No package manifest or lockfile exists, so the project has **no declared or installed application dependencies** evidenced in the workspace. React, Vite, Fastify, Zod, Prisma, PostgreSQL clients, or other tools mentioned in the earlier plan are recommendations only, not installed dependencies.

## 5. Existing database setup

No database setup exists: no schema, migration, seed, ORM configuration, SQL, Docker Compose, or local database service definition. Entity/table names in both planning documents are design proposals, not persisted data structures.

## 6. Existing configuration

No application configuration was found: no `package.json`, `pnpm-workspace.yaml`, `tsconfig`, Vite/Fastify configuration, `.env.example`, Docker Compose, CI workflow, deployment config, or logging/observability setup. `.dist/` exists but is empty and has no documented purpose; do not treat it as a build target without deciding what it is for.

Git commands report that this workspace is **not a Git repository**. There is no repository history/status to use for change tracking or rollback. No files were changed during this audit.

## 7. What is already implemented

**Product/research artifacts only:**

- A bounded public Instagram landing-page observation and evidence record.
- A core MVP implementation proposal with authentication, profile, feed, posts, likes, comments, follows, search, notifications, stack, and API suggestions.
- A broader master specification with the 30 supplied GemGram concepts, safety requirements, dependencies, roadmap, and candidate MVP.

**Application functionality:** None. There are no working sign-up, profile, social graph, post, feed, messaging, community, AI, notification, database, or responsive UI features.

## 8. What is missing against the master spec

| Master-spec area | Current status |
|---|---|
| Identity, authentication, sessions | Not implemented; no user/session schema or routes. |
| Profiles and settings | Not implemented. |
| Social graph, follows, Circles | Not implemented. |
| Content/media, post creation, feed | Not implemented; no media storage or access-control layer. |
| Likes, comments, replies, saves, shares | Not implemented. |
| Search/discovery | Not implemented. |
| Notifications | Not implemented. |
| Stories, Highlights, GemDrop | Not implemented. |
| Messaging/realtime | Not implemented. |
| Games, challenges, collaboration, communities | Not implemented. |
| AI and location features | Not implemented; appropriately remain later-stage proposals. |
| Privacy, moderation, reporting, blocking | No implementation or operational workflow. These are launch blockers for user-generated content, not optional polish. |
| Responsive/accessibility | No UI exists to evaluate. |
| API/database contracts | Only prose proposals; no executable schemas or migrations. |
| Tests, CI, monitoring, deployment | Not found. |

## 9. What can be reused

1. **REA notes:** retain as a constrained evidence source. The master spec correctly distinguishes the logged-out screen from unknown authenticated behavior.
2. **Earlier plan's stack proposal:** React + TypeScript + Vite, Fastify + TypeScript, PostgreSQL + Prisma, shared schemas, and object storage form a coherent small-team starting point. This stack is not installed or decided in code.
3. **Earlier plan's core data/API ideas:** users/sessions, media assets, posts, follows, unique likes, comments, notifications, cursor-based feed, and upload intents are reusable starting contracts.
4. **Master spec's product/safety decisions:** 17-area map, feature dependency ordering, one signature experiment at a time, no precise location in MVP, no public anonymity, no autonomous AI publishing, and the CREATE → PARTICIPATE → CONNECT → COLLABORATE → RETURN loop.
5. **Existing `.dist/` folder:** no contents or purpose to reuse are evidenced. Leave it untouched pending a decision.

## 10. What should change before implementation

No existing source code can be changed because none exists. Recommended planning/repository changes (not performed):

- Treat `GENGRAM_MASTER_FEATURE_SPEC.md` as authoritative. Mark the earlier MVP plan as a supporting/legacy technical proposal or reconcile its MVP and naming with the master spec.
- Resolve **GemGram vs GenGram** naming. The master spec uses GemGram; the workspace and earlier plan use GenGram. Keep the existing workspace path unchanged unless the project owner explicitly chooses to rename it.
- Record the stack choice in the master spec/ADR. The earlier plan recommends React/Vite, Fastify, PostgreSQL/Prisma and S3-compatible object storage; the master spec describes a monorepo and PostgreSQL but leaves the frontend/backend framework choice less explicit.
- Approve product decisions called out in the master spec before schema work: age/eligibility policy, public/private profile policy, Circle membership, media limits, moderation ownership/response targets, retention/deletion, and GemDrop MVP scope.
- Initialize version control before application files are added. The workspace currently has no `.git` repository, so changes cannot be reviewed or rolled back with Git.
- Define a safe environment-variable contract with `.env.example`; never commit real secrets. Decide local PostgreSQL/object-storage services and migration/backup approach.
- Specify the authentication/session and authorization model before implementing any feature that can expose personal or audience-scoped content.

## 11. Technical debt and risks

- **No executable baseline:** there is no app, build, test, or health check to validate. Every feature estimate is a greenfield estimate.
- **No version control:** changes would be difficult to compare, review, or revert until Git is initialized.
- **Product naming drift:** `GenGram` workspace/earlier document vs `GemGram` master/product spec can produce inconsistent package names, UI copy, and documentation.
- **Two plans can diverge:** the earlier MVP implementation plan and the master feature spec are both detailed. The master is explicitly the single source of truth, but the older file still presents itself as a full implementation plan and has a narrower scope. Future changes should be made in the master and then summarized or linked from the older plan.
- **Framework selection not yet locked in the master:** reuse the stack proposal only after recording an ADR; avoid silently treating Markdown recommendations as decisions.
- **Security/safety are not operationalized:** the master includes principles, but there are no abuse-report queue, moderator roles, retention jobs, auth protections, privacy controls, or staff procedures. Do not launch open UGC before these exist.
- **No data lifecycle:** retention, deletion, backups, media access, and account export are not implemented or configured.
- **`.dist/` is unexplained:** it is empty today. Avoid adding build output or generated source there until its purpose is agreed.
- **No deployment/runtime evidence:** no CI, hosting, database, object storage, or monitoring is configured. Do not assume an environment exists.

## 12. Recommended architecture

Use the master spec's modular monorepo proposal, with the earlier plan's concrete stack captured as a decision before implementation:

- **Web:** React + TypeScript + Vite; React Router; TanStack Query for server state; React Hook Form + Zod for form/schema validation; accessible original design tokens/components.
- **API:** Node.js + TypeScript + Fastify as a modular monolith; Zod boundary validation; versioned REST API and generated OpenAPI contract.
- **Database:** PostgreSQL with Prisma migrations and explicit SQL constraints/indexes. Keep durable state in the database.
- **Media:** S3-compatible object storage via short-lived upload intents; media metadata/ownership in PostgreSQL.
- **Auth:** server-managed opaque sessions, hashed server-side tokens, `HttpOnly`/`Secure`/`SameSite` cookies, CSRF protections, rate limits, and authorization checks on every resource.
- **Realtime:** none for the first authentication feature. Add WebSockets later only for rooms/collaboration where simultaneous state is required; persist events before fanout.
- **Repository layout:** `apps/web`, `apps/api`, `packages/contracts`, `packages/db`, `infra`, and `docs/architecture`. Keep feature code within feature modules.
- **First vertical path:** Authentication/session foundation → profile → social graph → post/media → feed → likes/comments → notifications → GemDrop experiment.

This is a recommendation based on the existing planning docs, not a claim that these components currently exist.

## 13. Recommended next implementation

Implement **Authentication and session foundation** first, matching the master spec. Begin with registration, login, logout, and session restoration; password reset/email delivery can be a separate follow-up unless launch requirements make it mandatory. Do not start social features until session identity and server-side authorization are established.

### Exact files to create for the first feature (proposed; none created by this audit)

The following paths are relative to the workspace root. There are no current source files to modify; all listed paths are **CREATE**. Keep the workspace folder name `GenGram` unless naming is separately approved.

#### Workspace and local configuration

- `package.json` — workspace scripts and package manager metadata.
- `pnpm-workspace.yaml` — `apps/*` and `packages/*` workspace boundaries.
- `tsconfig.base.json` — shared TypeScript compiler settings.
- `.gitignore` — build output, local env files, and generated files.
- `.env.example` — variable names/placeholders only; no secrets.
- `infra/docker-compose.yml` — local PostgreSQL service; object storage only if selected for the auth slice.
- `docs/architecture/decisions/0001-auth-session-and-stack.md` — approved framework, session, cookie, CSRF, and authorization decisions.

#### Shared contracts and database

- `packages/contracts/package.json`
- `packages/contracts/tsconfig.json`
- `packages/contracts/src/auth.ts` — registration/login/session request and response schemas.
- `packages/db/package.json`
- `packages/db/tsconfig.json`
- `packages/db/prisma/schema.prisma` — initial `User` and `Session` models, unique normalized email/handle, expiry/revocation fields.
- `packages/db/src/client.ts`
- `packages/db/src/index.ts`
- `packages/db/prisma/migrations/<generated-migration>/migration.sql` — generated after schema approval; never handwave migration history.

#### API

- `apps/api/package.json`
- `apps/api/tsconfig.json`
- `apps/api/src/server.ts` — process startup and graceful shutdown.
- `apps/api/src/app.ts` — Fastify app/plugin and route registration.
- `apps/api/src/plugins/database.ts`
- `apps/api/src/plugins/session.ts` — secure cookie/session handling and request identity.
- `apps/api/src/common/errors.ts` — stable API error envelope.
- `apps/api/src/modules/auth/auth.routes.ts`
- `apps/api/src/modules/auth/auth.schemas.ts`
- `apps/api/src/modules/auth/auth.service.ts`
- `apps/api/src/modules/auth/auth.repository.ts`
- `apps/api/src/modules/auth/password.ts` — password hashing/verification boundary.
- `apps/api/src/modules/auth/auth.routes.test.ts`
- `apps/api/src/modules/auth/auth.service.test.ts`

#### Web

- `apps/web/package.json`
- `apps/web/tsconfig.json`
- `apps/web/vite.config.ts`
- `apps/web/index.html`
- `apps/web/src/main.tsx`
- `apps/web/src/app/router.tsx`
- `apps/web/src/app/providers.tsx` — query/router/session providers.
- `apps/web/src/lib/api/client.ts` — typed fetch client with cookie credentials and error handling.
- `apps/web/src/features/auth/api.ts`
- `apps/web/src/features/auth/schema.ts`
- `apps/web/src/features/auth/hooks.ts`
- `apps/web/src/features/auth/components/AuthForm.tsx`
- `apps/web/src/features/auth/pages/LoginPage.tsx`
- `apps/web/src/features/auth/pages/RegisterPage.tsx`
- `apps/web/src/features/auth/pages/SessionGate.tsx`
- `apps/web/src/styles/tokens.css`

#### Modify

- **No existing application files should be modified** for the initial auth slice because none exist. Once the workspace is initialized, `package.json` and configuration files above are newly created. Update the master spec only if approved decisions change it; do not edit the Instagram research evidence to imply authenticated observations.

This manifest is a planning recommendation, not permission to write these files now. Tests are listed as future implementation artifacts; none were added or run during this audit.

## Inspection limitations

- The workspace is not a Git repository, so no tracked/untracked/modified distinction is available.
- No source code or dependency manifests exist to inspect for actual implementation, versions, or vulnerabilities.
- `.dist/` is empty in the inspected workspace; its intended use is unknown.
- The audit is a static file inventory and document comparison. No app was run, no dependencies were installed, and no application tests were run.
