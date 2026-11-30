param([string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $ProjectRoot 'backend\.env'
$csvPath = Join-Path $ProjectRoot 'database\sismology-osc.csv'
if (-not (Test-Path -LiteralPath $envFile)) { throw "No existe la configuración $envFile" }
if (-not (Test-Path -LiteralPath $csvPath)) { throw "No existe el catálogo del OSC: $csvPath" }

$cfg = @{ DB_HOST='localhost'; DB_PORT='5432'; DB_USERNAME='postgres'; DB_DATABASE='sismopaz_db'; DB_PASSWORD='' }
foreach ($line in Get-Content -LiteralPath $envFile) {
    if ($line -match '^\s*(DB_HOST|DB_PORT|DB_USERNAME|DB_DATABASE|DB_PASSWORD)\s*=\s*(.*?)\s*$') {
        $cfg[$Matches[1]] = $Matches[2].Trim([char]34, [char]39)
    }
}
$env:PGPASSWORD = $cfg.DB_PASSWORD
$safeCsvPath = $csvPath.Replace('\','/').Replace("'","''")
$sql = @"
BEGIN;
CREATE TEMP TABLE osc_catalogo (
  enlace_detalle text NOT NULL, magnitud numeric(4,2) NOT NULL,
  region_base text, profundidad numeric(7,2), distancia_epicentral text,
  observaciones text, responsable text, referencias text,
  latitud numeric(9,6) NOT NULL, longitud numeric(9,6) NOT NULL,
  fecha_hora_registro timestamp NOT NULL, fuente text
);
\copy osc_catalogo (enlace_detalle,magnitud,region_base,profundidad,distancia_epicentral,observaciones,responsable,referencias,latitud,longitud,fecha_hora_registro,fuente) FROM '$safeCsvPath' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')
DO `$`$ 
DECLARE
  r osc_catalogo%ROWTYPE;
  v_tipo integer;
  v_estado integer;
  v_usuario integer;
  v_fuente integer;
  v_sismo integer;
BEGIN
  SELECT id_tipo_magnitud INTO v_tipo FROM tipos_magnitud WHERE codigo='Ml';
  SELECT id_estado_sismo INTO v_estado FROM estados_sismo WHERE nombre='Publicado';
  SELECT id_usuario INTO v_usuario FROM usuarios WHERE correo='admin@sismopaz.bo';
  SELECT id_fuente INTO v_fuente FROM fuentes_sismicas WHERE nombre='Observatorio San Calixto' LIMIT 1;
  IF v_tipo IS NULL OR v_estado IS NULL OR v_usuario IS NULL OR v_fuente IS NULL THEN
    RAISE EXCEPTION 'Faltan catálogos necesarios para importar el catálogo OSC';
  END IF;
  FOR r IN SELECT * FROM osc_catalogo WHERE fuente='observatorio_san_calixto' ORDER BY enlace_detalle LOOP
    IF NOT EXISTS (SELECT 1 FROM sismos_fuentes sf WHERE sf.identificador_externo=r.enlace_detalle) THEN
      INSERT INTO sismos (id_tipo_magnitud,id_estado_sismo,id_usuario_registro,fecha_hora_utc,magnitud,profundidad_km,latitud,longitud,observacion_referencia,pais,departamento,provincia)
      VALUES (v_tipo,v_estado,v_usuario,
        (r.fecha_hora_registro AT TIME ZONE 'America/La_Paz' AT TIME ZONE 'UTC'),
        r.magnitud,r.profundidad,r.latitud,r.longitud,left(r.region_base,255),
        CASE WHEN r.latitud BETWEEN -22.90 AND -9.60 AND r.longitud BETWEEN -69.70 AND -57.40 THEN 'Bolivia' ELSE 'Internacional' END,
        CASE WHEN r.region_base ~ ',' THEN BTRIM(regexp_replace(r.region_base, '^.*,', '')) ELSE NULL END,
        NULLIF(BTRIM((regexp_match(r.region_base, '^\s*Prov\.\s*([^,]+)', 'i'))[1]), ''))
      RETURNING id_sismo INTO v_sismo;
      INSERT INTO sismos_fuentes (id_sismo,id_fuente,identificador_externo,fecha_consulta,es_fuente_principal)
      VALUES (v_sismo,v_fuente,r.enlace_detalle,NOW(),TRUE);
    END IF;
  END LOOP;
END `$`$;
DELETE FROM sismos_fuentes
WHERE id_fuente=(SELECT id_fuente FROM fuentes_sismicas WHERE nombre='Observatorio San Calixto' LIMIT 1)
  AND identificador_externo IN (SELECT enlace_detalle FROM osc_catalogo);
WITH eventos AS (
  SELECT s.id_sismo,s.fecha_hora_utc,s.magnitud,s.latitud,s.longitud,s.observacion_referencia,
         row_number() OVER (PARTITION BY s.fecha_hora_utc,s.magnitud,s.latitud,s.longitud,s.observacion_referencia ORDER BY s.id_sismo) AS rn
  FROM sismos s
  WHERE s.id_usuario_registro=(SELECT id_usuario FROM usuarios WHERE correo='admin@sismopaz.bo')
    AND EXISTS (SELECT 1 FROM osc_catalogo o WHERE s.fecha_hora_utc=(o.fecha_hora_registro AT TIME ZONE 'America/La_Paz' AT TIME ZONE 'UTC') AND s.magnitud=o.magnitud AND s.latitud=o.latitud AND s.longitud=o.longitud AND s.observacion_referencia=left(o.region_base,255))
), catalogo AS (
  SELECT o.*, (o.fecha_hora_registro AT TIME ZONE 'America/La_Paz' AT TIME ZONE 'UTC') AS fecha_utc,
         row_number() OVER (PARTITION BY (o.fecha_hora_registro AT TIME ZONE 'America/La_Paz' AT TIME ZONE 'UTC'),o.magnitud,o.latitud,o.longitud,left(o.region_base,255) ORDER BY o.enlace_detalle) AS rn
  FROM osc_catalogo o WHERE o.fuente='observatorio_san_calixto'
)
INSERT INTO sismos_fuentes (id_sismo,id_fuente,identificador_externo,fecha_consulta,es_fuente_principal)
SELECT e.id_sismo,(SELECT id_fuente FROM fuentes_sismicas WHERE nombre='Observatorio San Calixto' LIMIT 1),c.enlace_detalle,NOW(),TRUE
FROM eventos e JOIN catalogo c ON e.fecha_hora_utc=c.fecha_utc AND e.magnitud=c.magnitud
 AND e.latitud=c.latitud AND e.longitud=c.longitud AND e.observacion_referencia=left(c.region_base,255) AND e.rn=c.rn;
COMMIT;
SELECT count(*) AS total_catalogo FROM sismos_fuentes sf
JOIN fuentes_sismicas f USING(id_fuente) WHERE f.nombre='Observatorio San Calixto'
 AND sf.identificador_externo IN (SELECT enlace_detalle FROM osc_catalogo);
"@
$sqlPath = Join-Path $env:TEMP 'sismopaz-importar-historial.sql'
[System.IO.File]::WriteAllText($sqlPath, $sql, [System.Text.UTF8Encoding]::new($false))
$psqlPath = $null
foreach ($version in 19,18,17,16) {
  $candidate = "C:\Program Files\PostgreSQL\$version\bin\psql.exe"
  if (Test-Path $candidate) { $psqlPath = $candidate; break }
}
if (-not $psqlPath) {
  $psql = Get-Command psql -ErrorAction SilentlyContinue
  if ($psql) { $psqlPath = $psql.Source }
}
if (-not $psqlPath) { throw 'No se encontró psql. Instala las herramientas de PostgreSQL o agrega su carpeta bin al PATH.' }
& $psqlPath -w -v ON_ERROR_STOP=1 -U $cfg.DB_USERNAME -h $cfg.DB_HOST -p $cfg.DB_PORT -d $cfg.DB_DATABASE -f $sqlPath
if ($LASTEXITCODE -ne 0) { throw 'La importación del catálogo sísmico falló; la transacción quedó revertida.' }
