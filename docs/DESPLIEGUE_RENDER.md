# Despliegue gratuito de SismoPaz en Render

`render.yaml` crea un PostgreSQL 18 gratuito y un único servicio web gratuito. El servicio ejecuta Next.js y NestJS juntos; el navegador llama a `/api` en el mismo dominio y Next reenvía esas solicitudes a la API interna. Ambos recursos se ubican en Oregon para que la API use la red privada de Render.

## Límites del plan gratuito

- La web se duerme tras 15 minutos sin solicitudes y puede tardar cerca de un minuto en despertar.
- El servicio web comparte 750 horas gratuitas mensuales por espacio de trabajo.
- PostgreSQL gratuito tiene 1 GB, no ofrece backups administrados y vence 30 días después de crearse. Render da 14 días adicionales para actualizar el plan; después elimina la base.
- Este plan es apropiado para una demostración temporal. Conserva una copia local de la base y crea respaldos periódicos fuera de Render antes de la fecha de vencimiento.

## Publicar

1. Guarda y publica en la rama `main` el código de este repositorio, incluyendo `render.yaml`. No incluyas `.env`, credenciales ni volcados de bases de datos.
2. En Render, crea un **Blueprint** conectado al repositorio y selecciona `render.yaml`. Revisa que `sismopaz` y `sismopaz-db` indiquen el plan **Free** y Oregon. La base consume el único Postgres gratuito permitido por espacio de trabajo.
3. Render crea los recursos y ejecuta el build. La variable `DATABASE_URL` apunta a la URL interna de PostgreSQL; `JWT_SECRET` se genera de forma aleatoria.
4. Obtén la URL externa del Postgres en **Connect**. Desde una máquina con PostgreSQL 18, define esa URL como variable de entorno `DATABASE_URL` y restaura el respaldo local con:

   ```powershell
   pg_restore --verbose --no-owner --no-acl --clean --if-exists --dbname="$env:DATABASE_URL" "C:\ruta\al\respaldo.dump"
   ```

   Render permite conexiones externas con TLS. La URL de Render debe incluir `sslmode=require`; no la pegues en comandos visibles ni la guardes en el repositorio. La base deja el acceso externo abierto por defecto; luego de completar y validar la restauración, conviene quitar las reglas de IP externas si ya no necesitas conexiones desde fuera de Render. Las conexiones privadas de `sismopaz` siguen funcionando.
5. Verifica `https://<servicio>.onrender.com/`, `/api` y `/prevencion`. En el historial deben aparecer los 4.737 sismos de la copia local.

El respaldo diario local se puede activar con `scripts/instalar-backup-diario.ps1`. La copia se almacena fuera del repositorio en `%LOCALAPPDATA%\SismoPaz\backups`.

## Datos de la copia local preparada

Al preparar esta publicación, `sismopaz_db` tenía 31 tablas, 4.737 filas en `sismos`, 4.737 en `sismos_fuentes` y ocupaba cerca de 13 MB. El respaldo completo se guardó en `%LOCALAPPDATA%\SismoPaz\backups`; contiene datos de cuentas/reportes locales y no se debe compartir públicamente.
