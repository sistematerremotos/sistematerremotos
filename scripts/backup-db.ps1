param([string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $ProjectRoot 'backend\.env'
if (-not (Test-Path -LiteralPath $envFile)) { throw "No existe la configuración $envFile" }

$cfg = @{ DB_HOST='localhost'; DB_PORT='5432'; DB_USERNAME='postgres'; DB_DATABASE='sismopaz_db'; DB_PASSWORD='' }
foreach ($line in Get-Content -LiteralPath $envFile) {
    if ($line -match '^\s*(DB_HOST|DB_PORT|DB_USERNAME|DB_DATABASE|DB_PASSWORD)\s*=\s*(.*?)\s*$') {
        $cfg[$Matches[1]] = $Matches[2].Trim([char]34, [char]39)
    }
}
if (-not $cfg.DB_PASSWORD) { throw 'DB_PASSWORD no está definido en backend/.env' }
$env:PGPASSWORD = $cfg.DB_PASSWORD
$backupDir = Join-Path $env:LOCALAPPDATA 'SismoPaz\backups'
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupPath = Join-Path $backupDir "$($cfg.DB_DATABASE)-$stamp.dump"
$pgDumpPath = $null
foreach ($version in 19,18,17,16) {
    $candidate = "C:\Program Files\PostgreSQL\$version\bin\pg_dump.exe"
    if (Test-Path $candidate) { $pgDumpPath = $candidate; break }
}
if (-not $pgDumpPath) {
    $pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
    if ($pgDump) { $pgDumpPath = $pgDump.Source }
}
if (-not $pgDumpPath) { throw 'No se encontró pg_dump. Instala las herramientas de PostgreSQL o agrega su carpeta bin al PATH.' }
& $pgDumpPath -w -h $cfg.DB_HOST -p $cfg.DB_PORT -U $cfg.DB_USERNAME -Fc --no-owner $cfg.DB_DATABASE -f $backupPath
if ($LASTEXITCODE -ne 0) { Remove-Item -LiteralPath $backupPath -ErrorAction SilentlyContinue; throw 'pg_dump terminó con error.' }

# Conserva 30 días de respaldos locales.
Get-ChildItem -LiteralPath $backupDir -Filter "$($cfg.DB_DATABASE)-*.dump" -File |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
    Remove-Item -Force
Write-Output "Copia creada: $backupPath"
