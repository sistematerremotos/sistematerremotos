@echo off
:: ================================================================================
:: SCRIPT PARA SUBIR A GITHUB - SISTEMA DE TERREMOTOS (SismoPaz)
:: Repositorio: https://github.com/sistematerremotos/sistematerremotos
:: Rama: sprint-3-grupo-4-integracion (NO es main)
:: ================================================================================
:: ESTE SCRIPT NO ELIMINA NADA. Solo sube archivos en una rama nueva.
:: .env NO se sube (solo .env.example).
:: ================================================================================

setlocal enabledelayedexpansion

echo.
echo ================================================================================
echo  SUBIR A GITHUB - SISTEMA DE TERREMOTOS (SismoPaz)
echo  Rama: sprint-3-grupo-4-integracion (NO es main)
echo ================================================================================
echo.

:: Paso 1: Verificar que Git este instalado
echo [1/7] Verificando que Git este instalado...
git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Git no esta instalado.
    echo Instala Git desde: https://git-scm.com/
    pause
    exit /b 1
)
echo Git OK.

:: Paso 2: Verificar que estamos en la carpeta raiz del proyecto
echo [2/7] Verificando carpeta del proyecto...
if not exist ".gitignore" (
    echo ERROR: No se encontro .gitignore en la carpeta actual.
    echo Ejecuta este script desde la raiz del proyecto.
    pause
    exit /b 1
)
echo Carpeta OK.

:: Paso 3: Inicializar git local si no existe
echo [3/7] Inicializando repositorio Git local (en tu PC)...
git status >nul 2>&1
if %errorlevel% neq 0 (
    git init
    if %errorlevel% neq 0 (
        echo ERROR: No se pudo inicializar git.
        pause
        exit /b 1
    )
    echo Repositorio local creado en tu PC.
) else (
    echo Repositorio local ya existe.
)

:: Paso 4: Configurar usuario de Git (se guarda en tu PC)
echo [4/7] Configurando usuario de Git...
git config user.name >nul 2>&1
if %errorlevel% neq 0 (
    set /p nombre="Ingresa tu nombre de usuario de Git: "
    git config user.name "%nombre%"
)
git config user.email >nul 2>&1
if %errorlevel% neq 0 (
    set /p email="Ingresa tu email de Git: "
    git config user.email "%email%"
)
echo Usuario configurado en tu PC.

:: Paso 5: Conectar con GitHub y crear/cambiar a rama para Sprint 3
echo [5/7] Conectando a GitHub y creando rama...
git remote add origin https://github.com/sistematerremotos/sistematerremotos.git 2>nul
git remote set-url origin https://github.com/sistematerremotos/sistematerremotos.git

:: Verificar si la rama ya existe localmente
git rev-parse --verify sprint-3-grupo-4-integracion >nul 2>&1
if %errorlevel% equ 0 (
    echo La rama ya existe localmente, cambiando a ella...
    git checkout sprint-3-grupo-4-integracion
    if %errorlevel% neq 0 (
        echo ERROR: No se pudo cambiar a la rama existente.
        pause
        exit /b 1
    )
) else (
    echo Creando nueva rama sprint-3-grupo-4-integracion...
    git checkout -b sprint-3-grupo-4-integracion
    if %errorlevel% neq 0 (
        echo ERROR: No se pudo crear la rama.
        pause
        exit /b 1
    )
)
echo Rama lista: sprint-3-grupo-4-integracion (NO es main)

:: Paso 6: Agregar archivos y hacer commit
echo [6/7] Agregando archivos (respetando .gitignore)...
git add .
echo.
echo ================================================================================
echo  ARCHIVOS QUE SE SUBIRAN (según .gitignore):
echo ================================================================================
git status --short
echo.
echo NOTA: El archivo .env NO se sube (solo .env.example si existe).
echo Presiona cualquier tecla para continuar con el commit y push...
pause >nul

:: Crear archivo temporal para el mensaje de commit (evita problemas con saltos de línea en .bat)
echo feat(sprint3): Integracion Sprint 3 - Grupo 4 (Mapeo de Sismos y Riesgo Geografico)> commit-msg.txt
echo.>> commit-msg.txt
echo - Frontend: mapa publico, ficha tecnica, visor cartografico>> commit-msg.txt
echo - Backend: controlador y servicio publicos de sismos>> commit-msg.txt
echo - Base de datos: migracion y semilla de mapa de sismos>> commit-msg.txt
echo - .env no se sube (solo .env.example)>> commit-msg.txt
echo - Sin modificar funciones de otros sprints>> commit-msg.txt

git commit -F commit-msg.txt
del commit-msg.txt

if %errorlevel% neq 0 (
    echo ERROR: No se pudo hacer commit.
    pause
    exit /b 1
)

:: Paso 7: Subir a GitHub
echo [7/7] Subiendo a GitHub...
git push -u origin sprint-3-grupo-4-integracion
if %errorlevel% neq 0 (
    echo ERROR: No se pudo hacer push a GitHub.
    echo Posibles causas:
    echo 1. No tienes permisos de escritura en el repositorio.
    echo 2. Necesitas autenticarte con GitHub (usuario y token de acceso personal).
    echo 3. La rama ya existe en remoto con historial diferente.
    echo.
    echo SOLUCION: Ejecuta estos comandos manualmente si falla:
    echo   git pull --rebase origin sprint-3-grupo-4-integracion
    echo   git push -u origin sprint-3-grupo-4-integracion
    echo.
    pause
    exit /b 1
)

echo.
echo ================================================================================
echo  ¡EXITO! Proyecto subido a GitHub.
echo ================================================================================
echo Repositorio: https://github.com/sistematerremotos/sistematerremotos
echo Rama: sprint-3-grupo-4-integracion
echo URL: https://github.com/sistematerremotos/sistematerremotos/tree/sprint-3-grupo-4-integracion
echo.
echo Resumen de lo que se subio:
echo - Codigo fuente del Sprint 3 (backend, frontend, database)
echo - .gitignore (para que .env y dependencias no se suban)
echo - NO se subio: .env, node_modules, .next, dist, etc.
echo.
echo Nota: Los archivos quedaron guardados en TU PC y se subieron a GitHub.
echo No se elimino nada de la rama main.
echo ================================================================================
pause