<!-- modern-frontend-starter:conventions -->

## Project conventions

Architecture and folder rules: @docs/ARCHITECTURE.md

- `src/app` is routing only; domain code lives in `src/features/<feature>` and is imported through its `index.ts`.
- Pages/components get data only via a feature's async `services/`; only `src/lib/api/client.ts` calls `fetch`.
- `process.env` is read only in `src/config/env.ts`; site-wide constants live in `src/config/site.ts`.
- Before finishing any change run: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`.
