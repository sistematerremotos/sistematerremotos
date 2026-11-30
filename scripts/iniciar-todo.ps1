param(
    [int]$FrontendPort = 3000,
    [int]$BackendPort = 3001
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Host.UI.RawUI.WindowTitle = "SismoPaz - Consola Unificada del Sistema"

Clear-Host
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "      SISMOPAZ - CONSOLA UNIFICADA (TODO EN UNO)        " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "Ejecutando por fases en una sola terminal...`n" -ForegroundColor Gray

$root = Resolve-Path "$PSScriptRoot\.."
$frontendPort = $FrontendPort
$backendPort = $BackendPort

$env:Path = "C:\Program Files\nodejs;$env:Path"
$nodePath = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $nodePath -and (Test-Path "C:\Program Files\nodejs\node.exe")) {
    $nodePath = "C:\Program Files\nodejs\node.exe"
}
$npmPath = (Get-Command npm -ErrorAction SilentlyContinue).Source
if (-not $npmPath -and (Test-Path "C:\Program Files\nodejs\npm.cmd")) {
    $npmPath = "C:\Program Files\nodejs\npm.cmd"
}
$npxPath = (Get-Command npx -ErrorAction SilentlyContinue).Source
if (-not $npxPath -and (Test-Path "C:\Program Files\nodejs\npx.cmd")) {
    $npxPath = "C:\Program Files\nodejs\npx.cmd"
}
if (-not $nodePath -or -not $npmPath) {
    Write-Host "[ERROR] Node.js no está disponible." -ForegroundColor Red
    Write-Host "Instala Node.js LTS y vuelve a ejecutar el script." -ForegroundColor Red
    pause
    exit 1
}

# ==========================================
# FASE 1: BASE DE DATOS Y CATÁLOGO CU-03
# ==========================================
Write-Host "--------------------------------------------------------" -ForegroundColor Yellow
Write-Host "[FASE 1/3] VERIFICANDO BASE DE DATOS POSTGRESQL" -ForegroundColor Yellow
Write-Host "--------------------------------------------------------" -ForegroundColor Yellow

$dbSetup = Join-Path $PSScriptRoot 'iniciar-db.ps1'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $dbSetup
if ($LASTEXITCODE -ne 0) { throw 'Falló la preparación de PostgreSQL y del historial CU-03.' }

foreach ($port in @($frontendPort, $backendPort) | Select-Object -Unique) {
    $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($listeners) {
        $owners = ($listeners.OwningProcess | Sort-Object -Unique) -join ', '
        Write-Host "[ERROR] El puerto $port ya está ocupado por PID $owners. Cierra esa instancia de SismoPaz y vuelve a iniciar." -ForegroundColor Red
        exit 1
    }
}

# ==========================================
# FASE 2: BACKEND NESTJS
# ==========================================
Write-Host "`n--------------------------------------------------------" -ForegroundColor Yellow
Write-Host "[FASE 2/3] INICIANDO BACKEND (NESTJS :$backendPort)" -ForegroundColor Yellow
Write-Host "--------------------------------------------------------" -ForegroundColor Yellow

if (-not (Test-Path "$root\backend\node_modules")) {
    Write-Host "[INFO] Instalando dependencias del backend..." -ForegroundColor Gray
    & $npmPath install --prefix "$root\backend"
    if ($LASTEXITCODE -ne 0) { throw 'Falló npm install del backend.' }
}
Write-Host "[INFO] Compilando la versión actual del backend..." -ForegroundColor Gray
Push-Location "$root\backend"
try { & $npmPath run build; if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación del backend.' } } finally { Pop-Location }

Write-Host "[INICIANDO] Servidor Backend en puerto $backendPort..." -ForegroundColor Gray
$oldPort = $env:PORT
$env:PORT = "$backendPort"
$backendProcess = Start-Process -FilePath $nodePath -ArgumentList "dist/main.js" -WorkingDirectory "$root\backend" -PassThru -NoNewWindow
if ($null -eq $oldPort) { Remove-Item Env:PORT -ErrorAction SilentlyContinue } else { $env:PORT = $oldPort }

# Esperar a que el backend responda en el puerto elegido
$backendReady = $false
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Milliseconds 800
    $conn = Get-NetTCPConnection -LocalPort $backendPort -ErrorAction SilentlyContinue
    if ($conn) {
        $backendReady = $true
        break
    }
}

if ($backendReady) {
    Write-Host "[OK] Backend activo y escuchando en http://localhost:$backendPort" -ForegroundColor Green
} else {
    Write-Host "[AVISO] El backend está iniciando..." -ForegroundColor Yellow
}

# ==========================================
# FASE 3: FRONTEND NEXT.JS
# ==========================================
Write-Host "`n--------------------------------------------------------" -ForegroundColor Yellow
Write-Host "[FASE 3/3] INICIANDO FRONTEND (NEXT.JS :$frontendPort)" -ForegroundColor Yellow
Write-Host "--------------------------------------------------------" -ForegroundColor Yellow

if (-not (Test-Path "$root\frontend\node_modules")) {
    Write-Host "[INFO] Instalando dependencias del frontend..." -ForegroundColor Gray
    & $npmPath install --prefix "$root\frontend"
    if ($LASTEXITCODE -ne 0) { throw 'Falló npm install del frontend.' }
}

Write-Host "[INICIANDO] Servidor Web en puerto $frontendPort (Modo Desarrollo)..." -ForegroundColor Gray
$nextCli = Join-Path $root 'frontend\node_modules\next\dist\bin\next'
$oldApiUrl = $env:NEXT_PUBLIC_API_URL
$env:NEXT_PUBLIC_API_URL = "http://localhost:$backendPort/api"
$frontendProcess = Start-Process -FilePath $nodePath -ArgumentList ('"{0}" dev -p {1}' -f $nextCli, $frontendPort) -WorkingDirectory "$root\frontend" -PassThru -WindowStyle Hidden
if ($null -eq $oldApiUrl) { Remove-Item Env:NEXT_PUBLIC_API_URL -ErrorAction SilentlyContinue } else { $env:NEXT_PUBLIC_API_URL = $oldApiUrl }

# Esperar a que el frontend responda en el puerto elegido
$frontendReady = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 800
    $conn = Get-NetTCPConnection -LocalPort $frontendPort -ErrorAction SilentlyContinue
    if ($conn) {
        $frontendReady = $true
        break
    }
}

if ($frontendReady) {
    Write-Host "[OK] Frontend activo y escuchando en http://localhost:$frontendPort" -ForegroundColor Green
} else {
    Write-Host "[AVISO] El frontend está iniciando..." -ForegroundColor Yellow
}

# ==========================================
# RESUMEN Y NAVEGADOR
# ==========================================
Write-Host "`n========================================================" -ForegroundColor Cyan
Write-Host "     ¡TODO EL SISTEMA ESTÁ CORRIENDO EN ESTA TERMINAL!   " -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  • Frontend Web:      http://localhost:$frontendPort" -ForegroundColor White
Write-Host "  • Backend API REST:  http://localhost:$backendPort/api" -ForegroundColor White
Write-Host "  • Base de Datos:     PostgreSQL (sismopaz_db)" -ForegroundColor White
Write-Host "--------------------------------------------------------" -ForegroundColor Cyan
Write-Host "  • Credenciales de demostración: consulta README.md (cuentas CU-03)." -ForegroundColor Gray
Write-Host "========================================================`n" -ForegroundColor Cyan

Write-Host "Abriendo http://localhost:$frontendPort en tu navegador predeterminado..." -ForegroundColor Gray
Start-Process "http://localhost:$frontendPort"

Write-Host "`n[CONTROL] Presiona 'Q' o Ctrl+C en esta terminal para detener todos los servidores y salir.`n" -ForegroundColor Yellow

# Bucle de monitoreo interactivo en la misma consola
try {
    while ($true) {
        if ([System.Console]::KeyAvailable) {
            $key = [System.Console]::ReadKey($true).Key
            if ($key -eq [System.ConsoleKey]::Q -or $key -eq [System.ConsoleKey]::X -or $key -eq [System.ConsoleKey]::Escape) {
                Write-Host "`nDeteniendo servicios..." -ForegroundColor Yellow
                break
            }
        }
        if ($backendProcess.HasExited) {
            Write-Host "[ALERTA] El proceso Backend se ha detenido." -ForegroundColor Red
            break
        }
        Start-Sleep -Milliseconds 500
    }
} finally {
    Write-Host "`nCerrando Backend (PID $($backendProcess.Id))..." -ForegroundColor Gray
    Stop-Process -Id $backendProcess.Id -Force -ErrorAction SilentlyContinue

    Write-Host "Cerrando Frontend (PID $($frontendProcess.Id))..." -ForegroundColor Gray
    Stop-Process -Id $frontendProcess.Id -Force -ErrorAction SilentlyContinue

    Write-Host "`n[OK] Procesos de SismoPaz solicitados para detener.`n" -ForegroundColor Green
}
