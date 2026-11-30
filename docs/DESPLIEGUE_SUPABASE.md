# Despliegue de SismoPaz en Supabase

## Credenciales locales

Crear `backend/.env.deploy.local` (ignorado por Git) con:

```env
DATABASE_URL=postgresql://postgres.PROJECT_REF:CLAVE@POOLER:6543/postgres
MIGRATION_DATABASE_URL=postgresql://postgres:CLAVE@db.PROJECT_REF.supabase.co:5432/postgres
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_STORAGE_BUCKET=informes
```

Los caracteres reservados de la contraseña deben codificarse en las URL (`#` como `%23`). La clave `service_role` es exclusiva del backend y nunca debe exponerse al frontend.

## Verificación y despliegue

Desde `backend/`:

```powershell
npm run supabase:check
npm run supabase:deploy
```

El despliegue:

1. Registra y aplica en orden los SQL de `database/`.
2. Rechaza una base con tablas preexistentes sin historial para evitar sobrescrituras.
3. Carga el catálogo académico definido en la migración 13. El CSV OSC queda como respaldo y solo se importa manualmente con `--import`.
4. Crea el bucket privado `informes`, limitado a PDF, CSV y XLSX de hasta 10 MB.
5. Habilita RLS y retira a `anon`/`authenticated` el acceso directo a las tablas; todo el tráfico pasa por NestJS.

En Vercel, el backend debe recibir `DATABASE_URL`, `DB_SSL=true`, `DB_POOL_MAX=1`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_STORAGE_BUCKET`. `MIGRATION_DATABASE_URL` se usa únicamente desde un entorno administrativo para migraciones y no es necesaria durante la ejecución del API.

Los informes nuevos se guardan en Supabase Storage. Sin variables de Supabase, el desarrollo local conserva el almacenamiento en `backend/storage/informes`.
