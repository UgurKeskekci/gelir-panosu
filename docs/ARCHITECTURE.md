# Architecture

This project is a static-first frontend built so that a backend can be added later without moving files around. Read this before adding folders, features or any server code.

## Folder map

```
.
├── public/                     static assets served as-is (favicon, og images, fonts)
├── docs/ARCHITECTURE.md        this file
├── .env.example                documented env vars (committed); real values in .env.local (ignored)
└── src/
    ├── app/                    ROUTING ONLY (Next.js App Router)
    │   ├── layout.tsx          root <html>, global metadata, globals.css
    │   ├── globals.css         Tailwind v4 entry + design tokens (@theme)
    │   ├── not-found.tsx       404
    │   ├── robots.ts, sitemap.ts
    │   ├── (site)/             route group: public pages sharing header/footer
    │   │   ├── layout.tsx
    │   │   └── page.tsx        "/"
    │   └── api/                (later) route handlers — see "Backend growth paths"
    ├── components/
    │   ├── ui/                 reusable primitives: button, input, card... (shadcn/ui lands here)
    │   ├── layout/             site-header, site-footer, container, shells
    │   └── shared/             composed components used by 2+ features
    ├── features/               one folder per domain feature (see below)
    ├── config/
    │   ├── site.ts             site-wide constants: name, description, nav, links
    │   └── env.ts              the ONLY place that reads process.env (zod-validated)
    ├── lib/
    │   ├── utils.ts            cn() and small pure helpers
    │   └── api/client.ts       typed fetch wrapper used by services
    ├── hooks/                  generic client hooks (not feature-specific)
    └── types/                  cross-feature shared types
```

## Feature modules

```
src/features/<feature>/
├── components/     UI that only this feature uses
├── data/           static typed data (the "fake backend" of today)
├── services/       async functions = the only way to get this feature's data
├── types.ts        the feature's domain types
└── index.ts        public API of the feature (what pages may import)
```

Rules:

1. `app/` files stay thin: import from `@/features/<x>` and `@/components/*`, compose, export metadata. No data literals, no business logic.
2. Import a feature only through its `index.ts`. Feature A never reaches into `features/b/components/...`.
3. Nobody reads `data/` except the feature's own `services/`. Nobody calls `fetch` except `lib/api/client.ts` (used by services).
4. Services are `async` and return domain types from day one:

```ts
// src/features/projects/services/get-projects.ts
import { projects } from "../data/projects";
import type { Project } from "../types";

export async function getProjects(): Promise<Project[]> {
  return projects;
  // backend arrives → return api.get<Project[]>("/projects");
}
```

When the backend arrives, only the body of these functions changes. Pages, components and types stay untouched.

5. Promote on second use: a component starts inside its feature; when a second feature needs it, move it to `components/shared` (or `components/ui` if it is a dumb primitive).

## Naming

- Files and folders: `kebab-case` (`site-header.tsx`, `get-projects.ts`). Components: `PascalCase` named exports. No default exports except where Next.js requires them (`page`, `layout`, `not-found`, `robots`, `sitemap`, route files).
- Always import with the `@/` alias across folders; relative imports only inside the same feature.
- Client components are the exception: add `"use client"` only to the leaf that needs state/effects/browser APIs.
- Env: browser-visible vars start with `NEXT_PUBLIC_`, are declared in `.env.example`, and are added to the schema in `config/env.ts`. Secrets are never `NEXT_PUBLIC_`.

## Backend growth paths

Pick one when the need appears. None of them requires restructuring.

### A. Backend inside this app (forms, small CRUD, auth, a database)

```
src/app/api/<resource>/route.ts     HTTP endpoints (route handlers)
src/server/                         server-only code — never imported by client components
├── db/                             ORM client, schema, migrations
├── services/                       business logic used by route handlers / server actions
└── auth/
```

- Add `import "server-only";` at the top of files in `src/server/`.
- Add a server env schema (non-`NEXT_PUBLIC_` vars) in `config/env.ts`, kept separate from the client schema.
- Feature services switch from `data/` to `api.get(...)` or call `src/server/services` directly from server components.
- If `output: "export"` was enabled in `next.config.ts`, remove it — static export cannot run route handlers or server actions.

### B. Separate backend (any language, another repo or host)

- Set `NEXT_PUBLIC_API_URL` in `.env.local`; `lib/api/client.ts` already prefixes every request with it.
- Feature services switch to `api.get/post/...`. Put request/response DTO types next to the service or in `types/`.
- The site can stay fully static if data is fetched at build time, or fetch client-side.

### C. Monorepo (frontend + backend + shared packages in one repo)

```
apps/web/          this project, moved as-is
apps/api/          the backend
packages/shared/   types, zod schemas, constants shared by both
```

- Use the package manager's workspaces (pnpm/npm) and optionally Turborepo. Because all imports use `@/`, moving this project into `apps/web/` needs no code changes.

## Adding things — quick reference

| I want to add...                                       | Put it in...                                                                 |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| a new page `/about`                                    | `src/app/(site)/about/page.tsx` (thin) + a feature if it has its own data/UI |
| a section with its own data                            | `src/features/<name>/`                                                       |
| a button/input/card primitive                          | `src/components/ui/`                                                         |
| a pages group with a different shell (dashboard, auth) | new route group `src/app/(dashboard)/layout.tsx`                             |
| a global constant / nav item                           | `src/config/site.ts`                                                         |
| a new env var                                          | `.env.example` + `src/config/env.ts`                                         |
| a generic hook                                         | `src/hooks/`                                                                 |
| an API endpoint                                        | `src/app/api/...` + `src/server/` (path A)                                   |
