# Plan de trabajo y manual de CU-03

Esta entrega convierte la especificación del Sprint 3 en funciones utilizables del sistema SismoPaz. CU-03 reúne consulta pública del historial, suscripciones territoriales, notificaciones de alertas y reportes ciudadanos de intensidad percibida, con revisión posterior por sismología.

## Plan de implementación

| Etapa | Trabajo | Resultado |
|---|---|---|
| 1. Revisión | Contrastar el documento Sprint 3 con el código y el esquema PostgreSQL existentes | Identificados autenticación JWT, suscripciones parciales y pantallas de demostración sin persistencia |
| 2. Datos | Aplicar una migración aditiva para integridad, índices, catálogos y cuenta operadora; cargar el historial OSC | `database/05-sprint-3-cu03.sql`, `database/sismology-osc.csv` |
| 3. API | Exponer historial, guías, MMI, reportes, revisión, notificaciones y publicación de alertas | Rutas bajo `/api/prevencion` |
| 4. Interfaz | Conectar historial, filtros, guías, reporte con GPS/manual, avisos y bandeja de revisión | Rutas `/prevencion`, `/reportar` y `/auditoria` |
| 5. Entrega | Documentar arranque, uso, credenciales y recuperación | Este manual y actualización del README |

## Implementación y verificación de requisitos

- **RF-01:** historial de eventos publicados o revisados, orden descendente y filtros por fechas, magnitud y ubicación.
- **RF-02:** reporte autenticado con coordenadas obligatorias, intensidad MMI I–XII, comentario, precisión GPS y vínculos opcionales. Se inicia como Pendiente.
- **RF-03:** el perfil conserva una fila por usuario y macrodistrito; se puede activar, pausar y reactivar.
- **RF-04:** al publicar una alerta global o territorial, se guardan avisos para las cuentas que tienen suscripciones activas coincidentes. El centro permite marcar cada aviso como leído.
- **Revisión:** únicamente Sismólogo puede revisar reportes y guardar estado, identidad, fecha y observación.
- **Acceso a alertas:** Sismólogo, Administrador u Operador de eventos sísmicos.
- **RNF-01/02:** operaciones personales usan JWT y toman el usuario desde la identidad validada en el servidor. La API limita reportes y notificaciones a su propietario.
- **RNF-03:** DTOs, coordenadas acotadas, claves foráneas, catálogos MMI/estado y unicidad de suscripción/notificación.
- **RNF-04:** el historial limita la respuesta a 200 eventos y cuenta resultados coincidentes. El objetivo de tres segundos bajo carga normal requiere una medición de rendimiento; la compilación no demuestra ese umbral.
- **RNF-05:** estados vacíos, validación nativa de campos obligatorios y mensajes de error comprensibles; los errores que devuelve la API aparecen en un aviso general y no siempre junto al campo.
- **RNF-06:** el dictamen registra sismólogo, hora y observación.
- **RNF-06 en la interfaz:** el ciudadano puede consultar sus reportes y ver el estado actual y la observación guardada.
- **RNF-07:** el script de copia/restauración está documentado más abajo.

## Preparar la instalación

1. Requiere PostgreSQL y Node.js, con credenciales de conexión configuradas en `backend/.env`.
2. Ejecuta `database/iniciar-db.bat`. Si la base no existe, crea esquema y semillas; en todos los casos aplica la migración CU-03 e importa el catálogo histórico OSC desde el CSV incluido.
3. Ejecuta `iniciar-todo.bat`, o arranca backend y frontend con los scripts ya incluidos.
4. Abre `http://localhost:3000`. El API atiende en `http://localhost:3001/api`.

La migración no vacía las tablas. Permite `id_macrodistrito` nulo en reportes y profundidad nula cuando no está disponible; incorpora índices, agrega el rol Operador y crea datos de guía si faltan. El importador del catálogo es repetible: identifica cada evento por el URL de su boletín para evitar duplicarlo.

## Uso por perfil

### Visitante

En **Prevención sísmica**, consulta el historial con filtros y las guías por fase. Cada fase muestra una ilustración original y permite descargar su PDF; también está disponible la guía completa de tres páginas. Para datos personales, inicia sesión.

### Ciudadano

En **Mi perfil / Zonas**, agrega macrodistritos, pausa una zona o reactiva una pausa previa. En **Reportar percepción**, concede permiso de ubicación o escribe latitud y longitud, selecciona la intensidad MMI y, opcionalmente, vincula un sismo del historial. El sistema confirma el número de reporte y lo deja Pendiente. La sección **Mis reportes** muestra su estado actual y la observación técnica cuando exista. La sección de prevención muestra los avisos propios y permite marcarlos leídos.

### Operador, sismólogo o administrador

En Prevención, registra una alerta global o selecciona cobertura por macrodistrito. La difusión se realiza en la misma transacción que guarda la alerta. Una persona con varias zonas coincidentes recibe un único aviso para esa alerta.

### Sismólogo

En **Auditoría ciudadana**, revisa la cola de reportes y dictamina Validado o Rechazado. Puede registrar una observación; el usuario, la fecha y el estado actual quedan almacenados.

## Cuentas de demostración

| Perfil | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@sismopaz.bo` | `Admin123!` |
| Sismólogo | `sismologo@sismopaz.bo` | `Sismologo123!` |
| Ciudadano | `ciudadano@sismopaz.bo` | `Ciudadano123!` |
| Operador de eventos sísmicos | `operador@sismopaz.bo` | `Operador123!` |

Son credenciales de demostración local. Los tres hashes de las cuentas existentes se guardan con bcrypt; la migración las restablece para que coincidan con esta tabla. Cambia esas contraseñas antes de usar datos reales.

## Copia de seguridad y recuperación

Las copias se guardan en `%LOCALAPPDATA%\SismoPaz\backups`, fuera del repositorio, y se retienen durante 30 días. En este entorno ya está registrada la tarea de Windows `SismoPaz-Backup-Diario`, que corre cada día a las 02:00 cuando la cuenta de Windows tiene sesión iniciada. En otra instalación se programa una vez con `powershell -ExecutionPolicy Bypass -File scripts/instalar-backup-diario.ps1`. Para crear una copia en cualquier momento, usa `powershell -ExecutionPolicy Bypass -File scripts/backup-db.ps1`.

También se puede generar una copia manual con `pg_dump` desde PowerShell en la raíz del proyecto:

```powershell
$env:PGPASSWORD = 'tu-clave-postgres'
pg_dump -h localhost -p 5432 -U postgres -Fc sismopaz_db -f "backup-sismopaz-$(Get-Date -Format yyyyMMdd-HHmm).dump"
```

Guarda las copias en un disco o ubicación separados del equipo de aplicación. Para restaurar en una base vacía:

```powershell
$env:PGPASSWORD = 'tu-clave-postgres'
createdb -h localhost -p 5432 -U postgres sismopaz_restore
pg_restore -h localhost -p 5432 -U postgres -d sismopaz_restore --no-owner --clean "backup-sismopaz.dump"
```

La operación real de recuperación debe hacerse primero sobre una base separada y comprobar que usuarios, reportes y notificaciones estén presentes antes de reemplazar producción.

## Rutas de API CU-03

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/prevencion/historial` | Público; `desde`, `hasta`, `magnitudMin`, `magnitudMax`, `ubicacion` opcionales |
| GET | `/api/prevencion/guias`, `/macrodistritos`, `/intensidades` | Público |
| GET | `/api/prevencion/notificaciones` | Autenticado; solo avisos propios |
| PATCH | `/api/prevencion/notificaciones/:id/leida` | Autenticado; solo aviso propio |
| POST | `/api/prevencion/reportes` | Autenticado; latitud, longitud, intensidad obligatorias |
| GET | `/api/prevencion/reportes/mios` | Autenticado; solo reportes propios |
| GET | `/api/prevencion/reportes/pendientes` | Sismólogo |
| PATCH | `/api/prevencion/reportes/:id/revision` | Sismólogo; estado Validado o Rechazado |
| POST | `/api/prevencion/alertas` | Operador, Sismólogo o Administrador |

## Alcance y supuestos de integración

La documentación del Sprint define una CU-03 integrada de prevención, historial, difusión y reportes. En este repositorio, el README previo asignaba reportes al Sprint 4 y describía guías como el Sprint 3; para cumplir el documento adjunto se conectaron aquí las tablas ya presentes de sismos, reportes, alertas, notificaciones y suscripciones. Los eventos solo visibles en historial son los que tengan estado `Publicado` o `Revisado`.

El historial se carga con el catálogo OSC incluido: 4.737 eventos registrados entre 2009 y noviembre de 2026 para Bolivia. Cada evento conserva su URL de boletín; la tabla lo enlaza para que se pueda revisar el registro original. La fuente declara licencia abierta ODbL / CC BY 4.0. La fecha se presenta como hora local de Bolivia (BOT).

El esquema existente exige ubicación de macrodistrito en reportes; la migración la vuelve opcional según el modelo del documento. Se presupone que `database/03-seed-data.sql` ya se ejecutó, para que estén disponibles los usuarios iniciales, catálogos y nueve macrodistritos.
