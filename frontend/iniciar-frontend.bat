@echo off
chcp 65001 >nul
title SismoPaz - Frontend Web (:3000)

echo ========================================================
echo   SISMOPAZ - FRONTEND NEXT.JS (PUERTO :3000)
echo ========================================================
echo.

cd /d "%~dp0"

powershell -NoProfile -Command "$lock = Get-Item 'package-lock.json' -ErrorAction SilentlyContinue; $installed = Get-Item 'node_modules\.package-lock.json' -ErrorAction SilentlyContinue; if ($lock -and (-not $installed -or $installed.LastWriteTimeUtc -lt $lock.LastWriteTimeUtc)) { exit 1 } else { exit 0 }"
if %errorlevel% neq 0 (
    echo [INFO] Instalando dependencias de Frontend...
    call npm ci
)

echo [OK] Iniciando Next.js en http://localhost:3000 ...
call npm run dev
if %errorlevel% neq 0 pause
