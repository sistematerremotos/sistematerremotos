# GUÍA DE INTEGRACIÓN Y UNIFICACIÓN DEL SISTEMA
## SPRINT 3: MAPEO DE SISMOS Y RIESGO GEOGRÁFICO (GRUPO 4)

Este documento contiene las directrices técnicas, arquitectónicas y recomendaciones fundamentales para unificar el **Sprint 3 (Grupo 4)** con los otros sprints del proyecto **SismoPaz (La Paz, Bolivia)** sin romper dependencias, contratos de API ni la integridad geodésica del sistema.

---

## 1. Alcance y Componentes que Pertenecen al Sprint 3

El Sprint 3 comprende la **Cartografía Georreferenciada Pública y Análisis de Riesgo Geográfico**:
- **Vista Principal Pública del Mapa:** `frontend/src/app/mapa/page.tsx`
- **Ficha Técnica Individual de Sismo:** `frontend/src/app/mapa/[sismoId]/page.tsx`
- **Visor Cartográfico Interactivo:** `frontend/src/components/mapa/SeismicMap.tsx`
- **Mapa Contextual de Hipocentro:** `frontend/src/components/mapa/ContextualMap.tsx`
- **Controlador API Pública:** `backend/src/modules/sismos/public-sismos.controller.ts` (Prefijo: `/api/public/sismos`)
- **Servicio Público de Sismos:** `backend/src/modules/sismos/public-sismos.service.ts`
- **DTO de Filtros Espaciotemporales:** `backend/src/modules/sismos/dto/public-sismos-query.dto.ts`
- **Migración y Seeds del Grupo 4:** `database/05-migration-mapa-sismos.sql` y `database/06-seed-mapa-demo.sql`

---

## 2. Recomendaciones Críticas para la Unificación

### A. Integración con Sprint 1 (Usuarios y Acceso Público)
1. **Regla de Cero Fricción (RNF07) — Sprint 3 sin inicio de sesión:**
   - Las rutas `/mapa` y `/mapa/[sismoId]` **NUNCA** deben ser envueltas en `<ProtectedRoute>` ni interceptadas por guards de autenticación en el frontend o backend.
   - **El Sprint 3 funciona sin requerir inicio de sesión.** Cualquier visitante puede consultar el catálogo de sismos, aplicar filtros y visualizar el modo emergencia en tiempo real sin iniciar sesión.
   - **Los otros sprints (1, 2, 4, 5, 6, 7) sí requieren inicio de sesión** para sus funciones privadas (registro de sismos, reportes ciudadanos, administración, alertas activas, estadísticas, etc.). Esta diferencia no debe afectar al Sprint 3.
2. **Compatibilidad con Usuarios Autenticados:**
   - Si el usuario inicia sesión (Ciudadano, Sismólogo o Administrador), el mapa y la ficha técnica del Sprint 3 siguen funcionando con normalidad.
   - El Sprint 3 debe seguir operando igual tanto para usuarios anónimos como autenticados, sin romper su comportamiento actual.

---

### B. Integración con Sprint 2 (Catálogo Oficial del Sismólogo)
1. **Consumo Exclusivo de Sismos Publicados:**
   - La consulta base en `public-sismos.service.ts` tiene un filtro estricto:
     ```sql
     WHERE estados_sismo.nombre = 'Publicado'
     ```
   - **Regla:** Cuando el Grupo 2 (Sismólogos) registre un nuevo sismo en estado `"Pendiente"` o `"Revisado"`, el Sprint 3 **NO** lo proyectará en el mapa ciudadano hasta que sea explícitamente cambiado a estado `"Publicado"`.
2. **Separación de Controladores:**
   - Sprint 3 usa: `PublicSismosController` (`/api/public/sismos` - Solo lectura `GET`).
   - Sprint 2 usa: `SismosController` (`/api/sismos` - `POST`, `PATCH`, `DELETE` con `@Roles(RoleName.SISMOLOGO)`).
   - Mantener ambos controladores en `sismos.module.ts` evita colisiones de rutas y garantiza la auditoría.

---

### C. Integración con Sprint 4 (Prevención y Cultura Sísmica) y Sprint 6 (Alertas y Evacuación)
1. **Enlaces desde el Modo Emergencia:**
   - En `frontend/src/app/mapa/page.tsx`, ante un sismo en tiempo real, el banner de emergencia puede enlazar de forma limpia a:
     - `/prevencion`: Guías del "Durante" y "Después" (Sprint 4).
     - `/alertas`: Directorio de auxilio (`tel:`) y puntos de evacuación (Sprint 6).
2. **Aislamiento en Tiempo Real:**
   - Durante la alerta de un sismo activo, el visor cartográfico aísla el histórico y proyecta **únicamente el sismo en emergencia** con zoom zonal adaptativo (`flyToBounds`). Al cerrarse la alerta, restaura el catálogo histórico automáticamente.

---

### D. Integración con Sprint 5 (Reportes Ciudadanos de Percepción MMI)
1. **Aislamiento de Calidad de Datos:**
   - Los reportes ciudadanos en estado `"Pendiente"` o sin validación sismológica **NO** se proyectan en el mapa histórico del Sprint 3.
   - Solo cuando el sismólogo valida y asocia reportes ciudadanos al catálogo oficial, estos se reflejan en el sismo oficial publicado correspondiente.

---

### E. Integración con Sprint 7 (Estadísticas y Reportes)
1. **Estructuras de Datos Compartidas:**
   - Las consultas estadísticas del Sprint 7 (`/api/estadisticas`) deben respetar las mismas tablas e índices creados en `05-migration-mapa-sismos.sql` (`sismos`, `municipios`, `macrodistritos`, `areas_urbanas_referencia`).
   - Utilizar siempre el estándar de fecha UTC (`fecha_hora_utc`) para consistencia en series de tiempo y conversiones a hora local BOT (UTC−4).


## 2.7. Regla de Acceso Público del Sprint 3 y Coexistencia con Otros Sprints (Crítico)

El Sprint 3 **debe seguir funcionando exactamente como lo hace ahora**, incluso después de integrarse con los otros sprints. Para evitar que el Sprint 3 se aísle o se rompa, aplicar las siguientes reglas:

1. **Acceso público sin fricción (RNF07):**
   - El Sprint 3 no requiere inicio de sesión para ninguna de sus funciones públicas: mapa, filtros, ficha técnica y modo emergencia.
   - Los otros sprints (1, 2, 4, 5, 6, 7) sí requieren autenticación para sus funciones privadas. Esta diferencia es intencional y no debe afectar al Sprint 3.

2. **Funciones con acceso parcial sin login (Alertas, Eventos, etc.):**
   - Funciones como **Alertas Rojas de Resguardo** (Sprint 6) y visualización de eventos publicados (Sprint 2) pueden tener comportamiento limitado para usuarios anónimos, pero **nunca deben bloquear ni romper el funcionamiento del Sprint 3**.
   - Si una función de otro sprint requiere login y el usuario no está autenticado, se debe mostrar un mensaje informativo o redirigir al login, **sin afectar la carga ni la navegación del mapa del Sprint 3**.

3. **No aislamiento del Sprint 3:**
   - Al integrarse con otros sprints, no envolver rutas de `/mapa` en guards de autenticación.
   - No condicionar la carga del mapa al resultado de peticiones de autenticación de otros módulos.
   - El comportamiento actual del Sprint 3 (mapa público, sin login, sin restricciones de acceso) debe preservarse al 100%.

4. **Integración sin romper dependencias:**
   - Los módulos de otros sprints deben registrarse de forma independiente en `app.module.ts` y `Sidebar.tsx`.
   - Si `app.module.ts` o `Sidebar.tsx` presentan conflictos al hacer merge, asegurar que ambos módulos estén registrados en sus respectivos `imports` y `nav-links`, sin eliminar ni sobrescribir lo ya existente del Sprint 3.


---

## 3. Integridad Geodésica y Estándares Técnicos (WGS 84 / PostGIS)
- **Datum Oficial:** Todo punto se expresa bajo **WGS 84 (`EPSG:4326`)**:
  - Latitud: entre `-90.0` y `90.0` (Para La Paz: aprox. `-16.50°`).
  - Longitud: entre `-180.0` y `180.0` (Para La Paz: aprox. `-68.15°`).
- **Simbología Paramétrica:**
  - **Radio:** Expresado en metros geodésicos reales sobre el terreno ($270\text{ m}$ a $3.5\text{ km}$) mediante la función `radioMetrosPorMagnitud(magnitud)`.
  - **Color por Profundidad Focal:**
    - Superficial (`0 – 30 km`): `#059669` (Verde Esmeralda).
    - Intermedia (`31 – 70 km`): `#EA580C` (Naranja Institucional).
    - Profunda (`> 70 km`): `#E11D48` (Rose 600 / Rojo severo, uso restringido).
- **Macrodistritos Oficiales GAMLP:**
  - `Cotahuma`, `Max Paredes`, `Periférica`, `San Antonio`, `Sur`, `Mallasa`, `Centro`, `Hampaturi`, `Zongo`.

---

## 4. Instrucciones para la Fusión / Merge en Git
Cuando vayas a integrar el repositorio unificado con los otros grupos:
1. Haz pull de la rama compartida: `git pull origin main`.
2. Conserva los archivos listados en la Sección 1 sin sobreescribir controladores de otros sprints.
3. Si `app.module.ts` o `Sidebar.tsx` presentan conflictos, simplemente asegúrate de que ambos módulos estén registrados en sus respectivos `imports` y `nav-links`.
4. Ejecuta las verificaciones de compilación:
   ```bash
   # Backend
   npm --prefix backend run build
   # Frontend
   npm --prefix frontend run build
   ```
   Ambos deben finalizar con código de salida 0 (`Exit Code 0`).
