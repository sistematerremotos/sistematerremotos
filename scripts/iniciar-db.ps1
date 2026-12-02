[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Host.UI.RawUI.WindowTitle = "SismoPaz - Inicialización de Base de Datos"

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   SISMOPAZ - CONFIGURACIÓN DE BASE DE DATOS (POSTGRESQL)" -ForegroundColor Cyan
Write-Host "========================================================`n" -ForegroundColor Cyan

$psqlPath = "psql"
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
    if (Test-Path "C:\Program Files\PostgreSQL\18\bin\psql.exe") {
        $psqlPath = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
    } elseif (Test-Path "C:\Program Files\PostgreSQL\17\bin\psql.exe") {
        $psqlPath = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
    } elseif (Test-Path "C:\Program Files\PostgreSQL\16\bin\psql.exe") {
        $psqlPath = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
    } else {
        Write-Host "[ERROR] No se encontró psql.exe en C:\Program Files\PostgreSQL\ ni en el PATH." -ForegroundColor Red
        exit 1
    }
}

$dbName = "sismopaz_db"
$dbUser = "postgres"
$dbHost = "localhost"
$dbPort = 5432
$dbPassword = "123"
$envFile = Join-Path $PSScriptRoot "..\backend\.env"
if (Test-Path -LiteralPath $envFile) {
    foreach ($line in Get-Content -LiteralPath $envFile) {
        if ($line -match '^\s*(DB_HOST|DB_PORT|DB_USERNAME|DB_DATABASE|DB_PASSWORD)\s*=\s*(.*?)\s*$') {
            $value = $Matches[2].Trim([char]34, [char]39)
            switch ($Matches[1]) {
                'DB_HOST' { $dbHost = $value }
                'DB_PORT' { $dbPort = [int]$value }
                'DB_USERNAME' { $dbUser = $value }
                'DB_DATABASE' { $dbName = $value }
                'DB_PASSWORD' { $dbPassword = $value }
            }
        }
    }
}
$env:PGPASSWORD = $dbPassword

Write-Host "[1/3] Verificando conexión al servidor PostgreSQL..." -ForegroundColor Yellow
$pgTest = & $psqlPath -w -U $dbUser -h $dbHost -p $dbPort -t -A -c "SELECT 1;" 2>$null
if ($pgTest -notmatch "1") {
    Write-Host "[ERROR] No se pudo conectar a PostgreSQL en $dbHost`:$dbPort con usuario $dbUser." -ForegroundColor Red
    Write-Host "Verifica que PostgreSQL esté iniciado y que backend/.env tenga credenciales correctas." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Servidor PostgreSQL disponible." -ForegroundColor Green

Write-Host "[2/3] Verificando si la base de datos '$dbName' existe..." -ForegroundColor Yellow
$dbExists = & $psqlPath -U $dbUser -h $dbHost -p $dbPort -t -A -c "SELECT 1 FROM pg_database WHERE datname='$dbName';" 2>$null

$dbDir = Resolve-Path "$PSScriptRoot\..\database"

if ($dbExists -match "1") {
    $tables = & $psqlPath -U $dbUser -h $dbHost -p $dbPort -d $dbName -t -A -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" 2>$null
    Write-Host "[OK] La base de datos '$dbName' ya existe con $tables tablas. No es necesario recrearla." -ForegroundColor Green
} else {
    Write-Host "[AVISO] La base de datos '$dbName' no existe. Creándola..." -ForegroundColor Yellow
    & $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -c "CREATE DATABASE $dbName WITH ENCODING='UTF8';"
    if ($LASTEXITCODE -ne 0) { throw "No se pudo crear la base de datos '$dbName'." }
    Write-Host "[OK] Base de datos creada." -ForegroundColor Green

    Write-Host "[3/3] Ejecutando esquema y datos semilla..." -ForegroundColor Yellow
    Write-Host "  -> Creando 31 tablas (02-schema.sql)..." -ForegroundColor Gray
    & $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\02-schema.sql"
    if ($LASTEXITCODE -ne 0) { throw 'Falló la creación del esquema de base de datos.' }
    Write-Host "  -> Insertando datos semilla (03-seed-data.sql)..." -ForegroundColor Gray
    & $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\03-seed-data.sql"
    if ($LASTEXITCODE -ne 0) { throw 'Falló la carga de datos semilla.' }
    Write-Host "[OK] Esquema y datos semilla insertados exitosamente." -ForegroundColor Green
}

$migracionesBase = @(
    '04-migration-usuarios-ci.sql',
    '07-migration-requiere-cambio-clave.sql',
    '08-migration-recovery-token.sql',
    '09-migration-reportes-danos.sql'
)
Write-Host "Aplicando migraciones base de usuarios y reportes..." -ForegroundColor Yellow
foreach ($migracion in $migracionesBase) {
    & $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\$migracion"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] No se pudo aplicar $migracion." -ForegroundColor Red
        exit 1
    }
}
Write-Host "[OK] Migraciones base aplicadas." -ForegroundColor Green

Write-Host "[3/3] Aplicando la migración aditiva de CU-03..." -ForegroundColor Yellow
& $psqlPath -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\05-sprint-3-cu03.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] La migración CU-03 no pudo aplicarse. Revisa el error de PostgreSQL." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] CU-03 y sus cuentas de demostración quedaron listos." -ForegroundColor Green

Write-Host "[4/5] Aplicando la migración de prevención sísmica..." -ForegroundColor Yellow
& $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\06-sprint-4-prevencion.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] La migración de prevención no pudo aplicarse." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Prevención sísmica preparada." -ForegroundColor Green

Write-Host "Aplicando la migración de informes estadísticos..." -ForegroundColor Yellow
& $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\10-migration-informes-estadisticos.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] La migración de informes estadísticos no pudo aplicarse." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Informes estadísticos preparados." -ForegroundColor Green

Write-Host "Aplicando clasificación geográfica del catálogo..." -ForegroundColor Yellow
& $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\11-migration-clasificacion-geografica.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] La clasificación geográfica no pudo aplicarse." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Catálogo priorizado para Bolivia." -ForegroundColor Green

Write-Host "[5/5] Cargando catálogo académico por municipio..." -ForegroundColor Yellow
& $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\13-reemplazo-catalogo-demostracion.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] No se pudo cargar el catálogo académico." -ForegroundColor Red
    exit 1
}

Write-Host "Aplicando Sprint 2: puntos de evacuacion..." -ForegroundColor Cyan
& $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\14-sprint-2-puntos-evacuacion.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error aplicando puntos de evacuacion." -ForegroundColor Red
    exit 1
}

Write-Host "Aplicando prevencion comunitaria..." -ForegroundColor Cyan
& $psqlPath -w -v ON_ERROR_STOP=1 -U $dbUser -h $dbHost -p $dbPort -d $dbName -f "$dbDir\15-prevencion-comunidad.sql"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error aplicando prevencion comunitaria." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Catálogo académico disponible para las consultas y el mapa." -ForegroundColor Green

Write-Host "`n========================================================" -ForegroundColor Cyan
Write-Host "   BASE DE DATOS LISTA Y VERIFICADA" -ForegroundColor Green
Write-Host "========================================================`n" -ForegroundColor Cyan
exit 0
