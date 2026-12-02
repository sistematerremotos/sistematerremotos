const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Client } = require(path.join(__dirname, '..', 'backend', 'node_modules', 'pg'));
const dotenv = require(path.join(__dirname, '..', 'backend', 'node_modules', 'dotenv'));

const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, 'backend', '.env.deploy.local') });

const mode = process.argv[2] || '--check';
const required = [
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_STORAGE_BUCKET',
];

for (const name of required) {
  if (!process.env[name]) throw new Error(`Falta ${name} en backend/.env.deploy.local`);
}

const migrations = [
  '02-schema.sql',
  '03-seed-data.sql',
  '04-migration-usuarios-ci.sql',
  '07-migration-requiere-cambio-clave.sql',
  '08-migration-recovery-token.sql',
  '09-migration-reportes-danos.sql',
  '05-migration-mapa-sismos.sql',
  '05-sprint-3-cu03.sql',
  '06-sprint-4-prevencion.sql',
  '10-migration-informes-estadisticos.sql',
  '11-migration-clasificacion-geografica.sql',
  '12-migration-seguridad-supabase.sql',
  '13-reemplazo-catalogo-demostracion.sql',
  '14-sprint-2-puntos-evacuacion.sql',
  '15-prevencion-comunidad.sql',
];

function dbClient() {
  return new Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
}

function withoutTransactionCommands(sql) {
  return sql
    .split(/\r?\n/)
    .filter((line) => !/^\s*(BEGIN|COMMIT)\s*;\s*$/i.test(line))
    .join('\n');
}

async function status(client) {
  const tables = await client.query(
    `SELECT COUNT(*)::int AS total
       FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
        AND table_name <> 'sismopaz_migrations'`,
  );
  const migrationsResult = await client.query(
    `SELECT to_regclass('public.sismopaz_migrations') IS NOT NULL AS existe`,
  );
  let applied = 0;
  if (migrationsResult.rows[0].existe) {
    applied = Number((await client.query('SELECT COUNT(*) AS total FROM sismopaz_migrations')).rows[0].total);
  }
  const hasCatalog = await client.query(`SELECT to_regclass('public.sismos_fuentes') IS NOT NULL AS existe`);
  const catalog = hasCatalog.rows[0].existe
    ? Number((await client.query('SELECT COUNT(*) AS total FROM sismos_fuentes')).rows[0].total)
    : 0;
  const security = await client.query(`
    SELECT COUNT(*) FILTER (WHERE c.relrowsecurity)::int AS rls,
           COUNT(*)::int AS total
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='public' AND c.relkind='r'`);
  const grants = await client.query(`
    SELECT COUNT(*)::int AS total FROM information_schema.role_table_grants
     WHERE table_schema='public' AND grantee IN ('anon','authenticated')`);
  console.log(`Base: ${tables.rows[0].total} tablas de SismoPaz; ${applied} migraciones; ${catalog} fuentes de catálogo.`);
  console.log(`Seguridad: RLS en ${security.rows[0].rls}/${security.rows[0].total} tablas; ${grants.rows[0].total} permisos directos anon/authenticated.`);
  return { tables: tables.rows[0].total, applied };
}

async function migrate(client) {
  const current = await status(client);
  if (current.tables > 0 && current.applied === 0) {
    throw new Error('La base contiene tablas sin historial de migraciones. Se detuvo para no sobrescribir datos.');
  }
  await client.query(`CREATE TABLE IF NOT EXISTS sismopaz_migrations (
    nombre varchar(200) PRIMARY KEY,
    checksum varchar(64) NOT NULL,
    aplicada_en timestamptz NOT NULL DEFAULT now()
  )`);

  for (const name of migrations) {
    const file = path.join(root, 'database', name);
    const source = fs.readFileSync(file, 'utf8');
    const checksum = crypto.createHash('sha256').update(source).digest('hex');
    const prior = await client.query('SELECT checksum FROM sismopaz_migrations WHERE nombre=$1', [name]);
    if (prior.rowCount) {
      if (prior.rows[0].checksum !== checksum) {
        console.warn(`Aviso: ${name} ya fue aplicada y su checksum local cambió; no se volverá a ejecutar.`);
        continue;
      }
      console.log(`Migración omitida (ya aplicada): ${name}`);
      continue;
    }
    await client.query('BEGIN');
    try {
      await client.query(withoutTransactionCommands(source));
      await client.query('INSERT INTO sismopaz_migrations(nombre,checksum) VALUES($1,$2)', [name, checksum]);
      await client.query('COMMIT');
      console.log(`Migración aplicada: ${name}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`Falló ${name}: ${error.message}`);
    }
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const headers = rows.shift();
  return rows.filter((r) => r.length === headers.length).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i]])));
}

async function importCatalog(client) {
  const csv = fs.readFileSync(path.join(root, 'database', 'sismology-osc.csv'), 'utf8');
  const rows = parseCsv(csv)
    .filter((r) => r.fuente === 'observatorio_san_calixto')
    .map((r) => ({
      ...r,
      magnitud: r.magnitud === '' ? null : Number(r.magnitud),
      profundidad: r.profundidad === '' ? null : Number(r.profundidad),
      latitud: r.latitud === '' ? null : Number(r.latitud),
      longitud: r.longitud === '' ? null : Number(r.longitud),
    }));
  await client.query(`CREATE TEMP TABLE osc_catalogo (
    enlace_detalle text PRIMARY KEY, magnitud numeric(4,2) NOT NULL, region_base text,
    profundidad numeric(7,2), distancia_epicentral text, observaciones text,
    responsable text, referencias text, latitud numeric(9,6) NOT NULL,
    longitud numeric(9,6) NOT NULL, fecha_hora_registro timestamp NOT NULL, fuente text
  ) ON COMMIT PRESERVE ROWS`);
  for (let i = 0; i < rows.length; i += 250) {
    const batch = rows.slice(i, i + 250);
    await client.query(
      `INSERT INTO osc_catalogo
       SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(
         enlace_detalle text, magnitud numeric, region_base text, profundidad numeric,
         distancia_epicentral text, observaciones text, responsable text, referencias text,
         latitud numeric, longitud numeric, fecha_hora_registro timestamp, fuente text)`,
      [JSON.stringify(batch)],
    );
  }
  await client.query(`DO $$
  DECLARE r osc_catalogo%ROWTYPE; v_tipo integer; v_estado integer; v_usuario integer; v_fuente integer; v_sismo integer;
  BEGIN
    SELECT id_tipo_magnitud INTO v_tipo FROM tipos_magnitud WHERE codigo='Ml';
    SELECT id_estado_sismo INTO v_estado FROM estados_sismo WHERE nombre='Publicado';
    SELECT id_usuario INTO v_usuario FROM usuarios WHERE correo='admin@sismopaz.bo';
    SELECT id_fuente INTO v_fuente FROM fuentes_sismicas WHERE nombre='Observatorio San Calixto' LIMIT 1;
    IF v_tipo IS NULL OR v_estado IS NULL OR v_usuario IS NULL OR v_fuente IS NULL THEN
      RAISE EXCEPTION 'Faltan catálogos base para importar el historial OSC';
    END IF;
    FOR r IN SELECT * FROM osc_catalogo ORDER BY enlace_detalle LOOP
      IF NOT EXISTS (SELECT 1 FROM sismos_fuentes WHERE identificador_externo=r.enlace_detalle) THEN
        INSERT INTO sismos (id_tipo_magnitud,id_estado_sismo,id_usuario_registro,fecha_hora_utc,magnitud,
          profundidad_km,latitud,longitud,observacion_referencia,pais,departamento,provincia)
        VALUES (v_tipo,v_estado,v_usuario,(r.fecha_hora_registro AT TIME ZONE 'America/La_Paz' AT TIME ZONE 'UTC'),
          r.magnitud,r.profundidad,r.latitud,r.longitud,left(r.region_base,255),
          CASE WHEN r.latitud BETWEEN -22.90 AND -9.60 AND r.longitud BETWEEN -69.70 AND -57.40 THEN 'Bolivia' ELSE 'Internacional' END,
          CASE WHEN r.region_base ~ ',' THEN btrim(regexp_replace(r.region_base, '^.*,', '')) ELSE NULL END,
          NULLIF(btrim((regexp_match(r.region_base, '^\\s*Prov\\.\\s*([^,]+)', 'i'))[1]), ''))
        RETURNING id_sismo INTO v_sismo;
        INSERT INTO sismos_fuentes(id_sismo,id_fuente,identificador_externo,fecha_consulta,es_fuente_principal)
        VALUES(v_sismo,v_fuente,r.enlace_detalle,now(),true);
      END IF;
    END LOOP;
  END $$`);
  const result = await client.query(
    `SELECT COUNT(*)::int AS total FROM sismos_fuentes sf JOIN fuentes_sismicas f USING(id_fuente)
      WHERE f.nombre='Observatorio San Calixto'`,
  );
  console.log(`Catálogo OSC disponible: ${result.rows[0].total} registros.`);
}

async function ensureBucket() {
  const base = process.env.SUPABASE_URL.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const name = process.env.SUPABASE_STORAGE_BUCKET;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const list = await fetch(`${base}/storage/v1/bucket`, { headers });
  if (!list.ok) throw new Error(`No se pudo consultar Storage (${list.status})`);
  const buckets = await list.json();
  if (buckets.some((bucket) => bucket.name === name)) {
    console.log(`Bucket privado ya existente: ${name}`);
    return;
  }
  const created = await fetch(`${base}/storage/v1/bucket`, {
    method: 'POST', headers,
    body: JSON.stringify({ id: name, name, public: false, file_size_limit: 10485760, allowed_mime_types: [
      'application/pdf', 'text/csv',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ] }),
  });
  if (!created.ok) throw new Error(`No se pudo crear el bucket (${created.status})`);
  console.log(`Bucket privado creado: ${name}`);
}

async function main() {
  const client = dbClient();
  await client.connect();
  try {
    if (mode === '--check') await status(client);
    else if (mode === '--migrate') await migrate(client);
    else if (mode === '--import') await importCatalog(client);
    else if (mode === '--bucket') await ensureBucket();
    else if (mode === '--all') { await migrate(client); await ensureBucket(); await status(client); }
    else throw new Error(`Opción desconocida: ${mode}`);
  } finally {
    await client.end();
  }
}

main().catch((error) => { console.error(`ERROR: ${error.message}`); process.exitCode = 1; });
