# AGENTS.md — SismoPaz

Local-first Windows project. No root manifest, workspaces, CI, pre-commit, or test runner: `backend/` and `frontend/` are separate npm projects, and PostgreSQL is a third manual dependency.

## Wiring
- `scripts/*.ps1` is the real orchestration; the root and per-folder `.bat` files are UTF-8 wrappers around them.
- Backend entry `backend/src/main.ts` → `app.module.ts`. No `setGlobalPrefix`: controllers hardcode their `api/...` paths. `GET /api` is a hand-maintained route index in `app.controller.ts` — update it when adding endpoints.
- Frontend entry `frontend/src/app/layout.tsx`; all HTTP goes through `src/lib/api.ts` (`apiFetch`, JWT in `localStorage` as `sismopaz_token`, base URL `NEXT_PUBLIC_API_URL` else `http://localhost:3001/api`).
- No `backend/src/config/` despite the README: TypeORM/dotenv config is inline in `app.module.ts`, with values from the gitignored `backend/.env` (copy from `.env.example`).

## Commands and prerequisites
Node/npm plus local PostgreSQL 16–18 (`postgres` / `123456`, DB `sismopaz_db`); ports 3000 and 3001 must be free.
- `iniciar-todo.bat`: DB check/create + schema/seed/migrations, `npm ci` when `node_modules/.package-lock.json` is older than `package-lock.json`, `tsc`, backend on :3001, frontend `npm run dev` on :3000, opens the browser. Q/Esc/X stops both and frees the ports.
- `validar-requisitos.bat` is not read-only: it copies `.env.example` → `.env`, runs `npm install`, compiles the backend, and overwrites `reporte-validacion.txt`.
- `detener-todo.bat` force-kills anything listening on 3000/3001, not only SismoPaz processes.
- Manual: `cd backend && npm ci && npx tsc -p tsconfig.build.json && node dist/main.js`; `cd frontend && npm ci && npm run dev`. Backend dev: `npm run start:dev` (ts-node-dev). Frontend `npm run lint` = `next lint`. There are no `test` scripts — don't assume a test runner.

## Database
- TypeORM `synchronize: false`. Schema changes need both `database/*.sql` and the matching entity under `backend/src/modules/*/entities/`.
- Fresh DB: `02-schema.sql` → `03-seed-data.sql` (these already contain `ci` and `requiere_cambio_clave`).
- Migration sets differ by script: `iniciar-todo.ps1` applies `04`, `07`, `05`, `06` on every run; `iniciar-db.ps1` and `resetear-db.ps1` apply only `05`, `06`. For a pre-existing DB, apply `04`/`07` manually if those columns are missing. All are idempotent.
- `resetear-db.ps1` option 3 drops and recreates `sismopaz_db` after the literal confirmation `CONFIRMAR`.
- `main.ts` seeds `admin@sismopaz.bo` on boot if absent.

## Docs drift — trust code over docs
- Registered API modules: auth, users, subscriptions, admin, sismos (including `/api/public/sismos`).
- `backend/src/modules/{alertas,prevencion,reportes,estadisticas}/` contain only `README.md`; they are not imported in `app.module.ts`, and their frontend routes are static "Módulo en desarrollo" pages. `API_REST.md` and the root README describe endpoints for them that do not exist. Check the controllers, not those docs, for real routes.

## UI constraints
Zinc-900 primary / orange-500 accent / zinc-100 background (`frontend/tailwind.config.ts`); `bg-rose-600` is reserved for severe seismic alerts, epicenters, and irreversible destructive actions. Buttons and inputs need `min-h-[44px]`; inputs use `focus:ring-orange-500/15`.
