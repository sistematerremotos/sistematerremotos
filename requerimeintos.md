**1\. Marco Referencial y Fuentes Oficiales (Bolivia + Chile)**

Para fundamentar el sistema ante la docente, se integra el marco legal e institucional de Bolivia con las buenas prácticas de gestión sísmica en tiempo real y educación preventiva de Chile:

**A. Marco Institucional y Normativo de Bolivia (Contexto Local - La Paz)**

1.  **Observatorio San Calixto (OSC) – Sismología en Bolivia:**

-   **Fuente:** <https://www.osc.org.bo/index.php/es/> | Informes y Reportes Sísmicos: <https://www.osc.org.bo/index.php/es/sismicidad/inforepor>
-   **Qué aporta al sistema:** Define los parámetros técnicos oficiales del catálogo sísmico en Bolivia (coordenadas WGS 84, hora UTC y hora local BOT, magnitud, profundidad focal —diferenciando sismos corticales <70 km<70 km de intermedios/profundos— y reportes de intensidad percibida por la población para elaborar informes sísmicos).

3.  **Ley N° 602 de Gestión de Riesgos (Estado Plurinacional de Bolivia / VIDECI):**

-   **Fuente:** <https://sea.gob.bo/digesto/CompendioII/W/218_L_602.pdf>
-   **Qué aporta al sistema:** Establece los principios de **Cultura de la Prevención** (Art. 5), **Acceso y Difusión de Información** oportuna sobre riesgos a la población, **Atención Prioritaria a Poblaciones Vulnerables**, el rol del Sistema de Alerta Temprana y la participación ciudadana en la gestión de riesgos.

5.  **Gobierno Autónomo Municipal de La Paz (GAMLP) – Atlas de Riesgos y Red 114:**

-   **Fuente:** Sistema de Información Territorial y Riesgos GAMLP: <https://sitservicios.lapaz.bo/sit/riesgos/>
-   **Qué aporta al sistema:** Delimitación territorial oficial por **Macrodistritos de La Paz** (Cotahuma, Max Paredes, Periférica, San Antonio, Sur, Mallasa, Centro, Hampaturi, Zongo), gestión comunitaria y familiar ante emergencias, mapeo de zonas de vulnerabilidad y la línea municipal de atención de emergencias **Red 114** (24/7).

**B. Benchmarking Internacional: Protocolos Sísmicos de Chile**

1.  **SENAPRED (Servicio Nacional de Prevención y Respuesta ante Desastres - Chile):**

-   **Fuente:** Portal oficial: <https://senapred.cl/> | Protocolo específico de Sismos: <https://senapred.cl/sismos/>
-   **Qué aporta al sistema:**

-   **Protocolo de actuación por etapas (Antes, Durante y Después):** Identificación de *Lugares de Protección Sísmica* (alejados de ventanas y objetos que puedan caer), regla de resguardo (*protegerse y afirmarse debajo o junto a un elemento firme*), **evacuación inmediata en construcciones de adobe o autoconstrucción** (clave para zonas de ladera y construcciones tradicionales en La Paz), corte de energía/gas, prohibición de ascensores y uso exclusivo de linternas.
-   **Alerta Roja de Resguardo en Tiempo Real:** Mensaje claro, inmediato y accionable para que el ciudadano se ponga en un lugar seguro.

3.  **CSN (Centro Sismológico Nacional – Universidad de Chile):**

-   **Fuente:** <https://www.csn.uchile.cl/centro-sismologico-nacional/politica-calidad/>
-   **Qué aporta al sistema:** Control de calidad y validación técnica antes de publicar un evento en el catálogo oficial. Se adapta mediante el **filtro de consenso ciudadano (umbral configurable, ej. 50 reportes)** y la auditoría obligatoria del Sismólogo antes de mostrar un evento reportado en el mapa histórico.

**Especificación Detallada de Requisitos Funcionales (RF)**

**Sprint 1: Gestión de Usuarios y Seguridad *(Grupo 18 - Parte B)***

-   **RF1.01 - Autenticación, Acceso Público y Autorización Basada en Roles:**

-  **Acceso Público por Defecto:** El sistema garantizará el acceso abierto y sin autenticación a todos los módulos críticos de emergencia y consulta ciudadana (visor cartográfico histórico y en tiempo real, Alertas Rojas de Resguardo, puntos de evacuación, directorio `tel:`, guías de prevención y estadísticas).

-  **Control de Acceso Autenticado:** Gestionará el registro e inicio de sesión seguro (validando unicidad de correo, robustez de contraseñas y emisión de tokens JWT) exclusivamente para habilitar funciones de participación y gestión bajo tres roles operativos: **Ciudadano Registrado** (reportes MMI y seguimiento zonal), **Sismólogo** y **Administrador**.

-   **RF1.02 - Administración de Perfil y Seguimiento Zonal por Macrodistrito:**

-   **Descripción:** El usuario autenticado podrá actualizar sus datos personales, modificar sus credenciales de acceso y configurar el **seguimiento zonal gratuito** seleccionando uno o varios macrodistritos oficiales del municipio de La Paz (GAMLP) de los cuales desea recibir notificaciones de emergencia.

-   **RF1.03 - Gobernanza de Cuentas y Acreditación Técnica:**

-   **Descripción:** El Administrador podrá habilitar o suspender cuentas de usuario y asignar el perfil técnico de **Sismólogo**, exigiendo obligatoriamente el registro de su acreditación profesional o respaldo institucional (ej. vinculación técnica tipo Observatorio San Calixto / gestión de riesgos).

**Sprint 2: Registro de Sismos y Monitoreo *(Grupo 19)***

-   **RF2.01 - Registro Oficial de Eventos Sísmicos:**

-   **Descripción:** El Sismólogo podrá ingresar eventos al catálogo sísmico oficial bajo parámetros compatibles con el Observatorio San Calixto: fecha y hora de origen en Tiempo Universal Coordinado (UTC), hora local calculada de Bolivia (BOT), magnitud calculada (Mw*Mw*​ o Ml*Ml*​), escala empleada, profundidad focal (Z*Z* en km) y coordenadas geodésicas bajo datum WGS 84.
-   **Cálculo Espacial:** Previo a la persistencia en la base de datos PostGIS, el sistema computará automáticamente la distancia epicentral y su relación espacial respecto a los macrodistritos del radio urbano de La Paz.

-   **RF2.02 - Panel de Monitoreo Técnico y Ciclo de Estados:**

-   **Descripción:** El sistema proveerá al Sismólogo un panel técnico ordenado cronológicamente (del evento más reciente al más antiguo) mostrando fecha/hora de origen, magnitud, escala, profundidad focal, coordenadas, fuente de procedencia y estado del evento.
-   **Ciclo de Vida:** Diferenciará los registros en tres estados: **"Pendiente"** (incluyendo alertas tempranas generadas por consenso ciudadano), **"Revisado"** y **"Publicado"** (único estado visible en el mapa histórico ciudadano).

-   **RF2.03 - Revisión, Validación y Trazabilidad de Eventos:**

-   **Descripción:** Exclusivamente el Sismólogo podrá revisar, actualizar parámetros técnicos (magnitud, escala instrumental, profundidad focal, coordenadas) y aprobar o rechazar eventos, tanto instrumentales como originados por reportes ciudadanos acumulados.
-   **Auditoría:** Toda modificación o cambio de estado registrará automáticamente la fecha/hora exacta, el usuario responsable y el historial inmutable de trazabilidad.

-   **RF2.04 - Control de Procedencia y Prevención de Duplicidad:**

-   **Descripción:** Cada evento contará con un identificador interno único, almacenando su fuente de procedencia (*Instrumental* o *Consenso Ciudadano*) y, cuando corresponda, el identificador externo de la fuente de origen.
-   **Detección de Coincidencias:** Antes de persistir un nuevo registro, el sistema evaluará coincidencias espaciotemporales (ventana de fecha/hora, proximidad geográfica, magnitud y profundidad), advirtiendo al Sismólogo ante posibles eventos duplicados.

**Sprint 3: Mapeo de Sismos y Riesgo Geográfico *(Grupo 4)***

-   **RF3.01 - Cartografía Georreferenciada del Historial Sísmico (WGS 84):**

-   **Descripción:** El sistema desplegará en su vista principal pública (sin requerir inicio de sesión) un visor cartográfico interactivo bajo datum WGS 84 que proyectará exclusivamente los eventos sísmicos oficiales en estado "Publicado" (catálogo histórico verificado), excluyendo reportes ciudadanos sin validación técnica.
-   **Simbología Paramétrica:** El diámetro de cada marcador será proporcional a la magnitud y su gradiente cromático responderá a la profundidad focal: superficial (0–30 km0–30 km), intermedia (31–70 km31–70 km) y profunda (>70 km>70 km). Al seleccionar un marcador, se desplegará un componente emergente con el resumen del evento.

-   **RF3.02 - Visualización de Evento Sísmico en Tiempo Real con Encuadre Zonal:**

-   **Descripción:** Ante la detección o activación de un sismo en tiempo real, el visor cartográfico público cambiará dinámicamente a modo emergencia y ejecutará un **zoom adaptativo automático que encuadre toda la zona afectada** (epicentro y radio/macrodistritos impactados), visualizando el evento en vivo para cualquier visitante o ciudadano sin necesidad de autenticación.

-   **RF3.03 - Despliegue Cronológico y Ficha Técnica Individual:**

-   **Descripción:** El sistema desplegará un listado interactivo ordenado del sismo histórico más reciente al más antiguo para La Paz (en UTC y hora local BOT), incluyendo paginación en servidor y un mensaje informativo si no se registran eventos en una ventana de 24 a 48 horas.
-   **Ficha Individual:** Cada evento dispondrá de una vista de detalle técnico con magnitud tipificada (Mw*Mw*​ o Ml*Ml*​), profundidad del hipocentro (km), coordenadas decimales, hora exacta, distancia epicentral al radio urbano y un mapa contextual centrado automáticamente en el epicentro.

-   **RF3.04 - Búsqueda y Filtrado Espaciotemporal:**

-   **Descripción:** El usuario podrá ejecutar consultas combinadas sobre el catálogo histórico filtrando por ubicación geográfica (Macrodistrito/Municipio), intervalo de fechas y rango de magnitudes. Tanto el listado como el mapa se actualizarán de forma asíncrona y reactiva, contando con un botón de restablecimiento de filtros.

**Sprint 4: Prevención y Cultura Sísmica *(Grupo 3)***

-   **RF4.01 - Guías Estructuradas de Prevención y Cultura Sísmica:**

-   **Descripción:** En alineación con el principio de *Cultura de la Prevención* de la Ley N° 602 (Bolivia) y los estándares operativos de SENAPRED (Chile), el sistema presentará contenidos instructivos en tres etapas cronológicas secuenciales:

1.  **Antes:** Plan familiar de emergencia, preparación de mochila de supervivencia e identificación de lugares de protección sísmica (diferenciando edificaciones sismorresistentes de construcciones de adobe o autoconstrucción en laderas de La Paz).
2.  **Durante:** Aplicación de la regla *Protegerse y Afirmarse* debajo o junto a un elemento firme, alejarse de ventanas/cables y prohibición de uso de ascensores.
3.  **Después:** Evacuación ordenada hacia puntos seguros, corte de energía eléctrica y gas, uso exclusivo de linternas y prevención ante réplicas.

-   **Accesibilidad:** Diseño optimizado para lectura rápida en dispositivos móviles mediante iconografía normalizada e interfaces tabuladas, accesible desde el menú principal y enlazado directamente desde la Alerta Roja.

-   **RF4.02 - Consulta de Recurrencia Sísmica Regional:**

-   **Descripción:** La población podrá consultar el historial de sismos oficiales validados filtrados por macrodistrito o municipio para analizar la recurrencia sísmica histórica de su sector.

-   **RF4.03 - Módulo de Gestión de Contenidos Preventivos (CMS):**

-   **Descripción:** El Administrador dispondrá de una interfaz dinámica de mantenimiento para crear, editar y actualizar los textos de las guías de cultura sísmica y los contactos institucionales del directorio de auxilio.

**Sprint 5: Evaluación de Daños y Reportes Ciudadanos *(Grupo 18 - Parte A)***

-   **RF5.01 - Captura de Reportes Ciudadanos de Intensidad Percibida (MMI):**

-   **Descripción:** Los usuarios autenticados podrán reportar la percepción de un movimiento telúrico mediante un formulario técnico que capture su ubicación vía API de geolocalización del dispositivo (registrando el margen de error horizontal en metros) o selección manual en mapa, junto con el nivel de intensidad percibido según una adaptación normalizada de la **Escala de Mercalli Modificada (MMI)**.

-   **RF5.02 - Regla de Umbral de Consenso Ciudadano (Control de Calidad):**

-   **Descripción:** Todo reporte ciudadano se registrará inicialmente en estado **"Pendiente"** y **no se mostrará en el mapa histórico público**.
-   **Agrupación y Umbral:** El sistema agrupará los reportes (limitando a 1 reporte por usuario autenticado por evento) según proximidad espacial y ventana temporal. Cuando un grupo de reportes sin evento asociado alcance o supere un umbral configurable de consenso (valor por defecto: ≥50≥50 reportes ciudadanos), el sistema generará automáticamente una notificación prioritaria en el panel del Sismólogo para su auditoría.

-   **RF5.03 - Auditoría, Asociación y Promoción al Catálogo Oficial:**

-   **Descripción:** El Sismólogo inspeccionará los reportes ciudadanos dictaminando su estado como **"Validado"**, **"Rechazado"** o **"Pendiente"**, pudiendo asociarlos a un evento sísmico ya existente o promover un grupo validado como nuevo evento dentro del catálogo histórico oficial (Sprint 2 y Sprint 3), retroalimentando así el mapa de intensidades observadas.

**Sprint 6: Alertas, Notificaciones y Puntos de Evacuación *(Grupo 2)***

-   **RF6.01 - Alerta Roja de Resguardo en Tiempo Real (Diferenciada por Ubicación):**

-   **Descripción:** El sistema desplegará públicamente (sin autenticación) las alertas sísmicas activas de La Paz en la interfaz principal, informando nivel de gravedad (*Informativa, Moderada o Severa*), mensaje oficial de contingencia, fecha/hora de emisión y cobertura por macrodistritos o alcance municipal global.
-   **Comportamiento Diferenciado en Tiempo Real:**

-   **Usuarios dentro de la zona afectada** (detectados mediante geolocalización activa o macrodistrito): Desplegará una **Alerta Roja de Resguardo prioritaria** ordenando ponerse en un lugar seguro e incluyendo accesos directos de un toque a las guías de prevención (Sprint 4) y puntos de evacuación.
-   **Usuarios fuera de la zona afectada:** Mostrará el aviso en el panel superior de alertas activas mientras el visor cartográfico encuadra la zona impactada. Las alertas cerradas se removerán dinámicamente de la vista pública activa.

-   **RF6.02 - Administración y Ciclo de Vida de Alertas:**

-   **Descripción:** Exclusivamente el usuario con rol **Sismólogo** podrá registrar, consultar, modificar y cerrar alertas sísmicas. Al crearse, se asienta con fecha/hora del sistema, estado **"Activa"** y macrodistritos seleccionados. Solo las alertas en estado **"Activa"** admitirán edición; al pasar a estado **"Cerrada"**, el sistema bloqueará su modificación o eliminación, conservando el registro histórico inmutable.

-   **RF6.03 - Centro de Notificaciones por Seguimiento Zonal:**

-   **Descripción:** El Ciudadano Registrado recibirá notificaciones internas persistentes cuando se emita una alerta en los macrodistritos que tiene en seguimiento (RF1.02), cuando se modifique su gravedad, cuando se expanda su cobertura geográfica o cuando sea declarada **"Cerrada"**, disponiendo de un centro de notificaciones con control de lectura (*leída / no leída*).

-   **RF6.04 - Directorio Telefónico de Emergencias de La Paz:**

-   **Descripción:** El sistema expondrá públicamente la nómina institucional de entidades de primera respuesta de La Paz (**Red Municipal 114 GAMLP**, **Bomberos 119**, **Policía Boliviana 110**, **Defensa Civil / VIDECI** y **Observatorio San Calixto**) con denominación, área de soporte funcional y enlace de marcación directa mediante protocolo tel:.

-   **RF6.05 - Gestión y Georreferenciación de Puntos de Evacuación:**

-   **Descripción:** El Administrador podrá registrar, actualizar y desactivar zonas de seguridad y puntos de evacuación de La Paz (nombre, macrodistrito, dirección, coordenadas geográficas, capacidad estimada y estado de disponibilidad), mientras que los ciudadanos podrán consultarlos libremente en un mapa interactivo sin iniciar sesión.

**Sprint 7: Reportes y Estadísticas (Grupo 14)**

**Objetivo del Sprint:** Desarrollar un módulo que permita consolidar, analizar, comparar y presentar información estadística sobre la actividad sísmica del municipio de La Paz, utilizando los datos oficiales y los reportes ciudadanos recopilados en los Sprints anteriores. Asimismo, permitirá generar informes técnicos y administrativos para apoyar el análisis y la toma de decisiones.

**Actores participantes:**

-   **Sismólogo:** realiza análisis estadísticos, genera informes técnicos e incorpora observaciones y conclusiones profesionales.
-   **Administrador:** consulta indicadores generales, genera informes administrativos y consulta el historial de documentos.
-   **Ciudadano / Visitante:** puede consultar los indicadores y estadísticas habilitados para acceso público, sin autenticación.

**RF7.01 - Dashboard y Consolidación de Indicadores Estadísticos**

**Descripción:** El sistema consolidará y presentará los principales indicadores de actividad sísmica del municipio de La Paz mediante un dashboard interactivo compuesto por tarjetas informativas, gráficos y diagramas estadísticos.

El panel incluirá:

-   Total de eventos sísmicos oficiales publicados.
-   Magnitud máxima, mínima y promedio registrada.
-   Distribución de eventos según su profundidad focal (superficial, intermedia y profunda).
-   Frecuencia de eventos por período de tiempo.
-   Cantidad de eventos registrados por macrodistrito.
-   Indicadores generales de participación ciudadana.

Los indicadores se actualizarán cuando se incorporen nuevos eventos oficiales o se modifiquen los registros que intervienen en los cálculos estadísticos.

**RF7.02 - Análisis Comparativo y Tendencias de Actividad Sísmica**

**Descripción:** El sistema permitirá analizar el comportamiento histórico de la actividad sísmica mediante comparaciones entre diferentes períodos de tiempo e identificación de tendencias estadísticas.

Permitirá:

-   Comparar la frecuencia de eventos entre diferentes períodos.
-   Analizar variaciones de magnitud promedio.
-   Identificar períodos con mayor o menor cantidad de eventos.
-   Visualizar la evolución histórica de la actividad sísmica mediante gráficos de series temporales.
-   Analizar la recurrencia histórica de eventos por período.

El análisis será exclusivamente estadístico e histórico, sin representar predicciones de futuros terremotos.

**RF7.03 - Distribución Estadística de Eventos por Macrodistritos**

**Descripción:** El sistema permitirá analizar la distribución geográfica de los eventos sísmicos oficiales registrados en el municipio de La Paz, mediante tablas, gráficos comparativos y clasificaciones estadísticas por macrodistrito.

Incluirá:

-   Identificación de macrodistritos con mayor cantidad de eventos sísmicos.
-   Generación de rankings según la frecuencia de eventos registrados.
-   Consulta de magnitudes promedio y máximas por macrodistrito.
-   Comparación de la actividad sísmica entre diferentes sectores.
-   Clasificación de eventos según su profundidad focal por sector geográfico.

Los análisis utilizarán las coordenadas geográficas WGS 84 y exclusivamente los eventos oficiales en estado "Publicado".

**RF7.04 - Generación de Informes Estadísticos con Análisis Técnico**

**Descripción:** El sistema permitirá al Sismólogo y al Administrador generar informes estadísticos personalizados mediante la selección de parámetros de análisis y criterios de consulta.

El sistema generará automáticamente los resultados estadísticos, tablas y gráficos correspondientes, permitiendo incorporar información complementaria antes de finalizar el documento.

Los parámetros de consulta incluirán:

-   Intervalo de fechas.
-   Macrodistrito o municipio.
-   Rango de magnitudes.
-   Clasificación por profundidad focal.
-   Tipo de información estadística.

Adicionalmente, el Sismólogo podrá incorporar observaciones, conclusiones técnicas y recomendaciones profesionales basadas en los resultados obtenidos.

El Administrador podrá elaborar informes administrativos, mientras que la incorporación de conclusiones técnicas estará reservada al Sismólogo.

Cada informe incluirá título, período de análisis, parámetros utilizados, resultados estadísticos, responsable de elaboración y fecha de generación.

**RF7.05 - Exportación de Informes Técnicos y Estadísticos**

**Descripción:** El sistema permitirá exportar los resultados de las consultas y análisis estadísticos en diferentes formatos digitales para facilitar su almacenamiento, presentación y procesamiento posterior.

Los formatos disponibles serán:

-   **PDF:** informes técnicos y administrativos con tablas, gráficos, resultados y conclusiones cuando corresponda.
-   **CSV:** exportación de registros y resultados tabulares para su procesamiento externo.
-   **XLSX:** hojas de cálculo que permitan organizar y analizar los datos estadísticos.

Los documentos incluirán el período analizado, los filtros aplicados y la fecha de generación.

**RF7.06 - Estadísticas de Participación Ciudadana y Reportes MMI**

**Descripción:** El sistema consolidará indicadores relacionados con los reportes ciudadanos de intensidad percibida (MMI), permitiendo analizar el nivel de participación y la distribución de las observaciones recibidas en el municipio de La Paz.

Incluirá:

-   Cantidad total de reportes ciudadanos recibidos.
-   Distribución de reportes por macrodistrito.
-   Clasificación según los niveles de intensidad MMI.
-   Porcentaje de reportes validados, rechazados y pendientes.
-   Cantidad de eventos oficiales asociados a reportes ciudadanos.

La información será utilizada exclusivamente con fines estadísticos. El sistema no modificará los estados ni realizará la validación de los reportes, ya que estas funciones corresponden al Sprint 5.

Los resultados podrán presentarse mediante gráficos y tablas, respetando la privacidad de los ciudadanos.

**RF7.07 - Historial y Consulta de Informes Generados**

**Descripción:** El sistema mantendrá un registro histórico de los informes estadísticos generados por usuarios autorizados, permitiendo consultar y recuperar documentos anteriormente elaborados.

Cada registro almacenará:

-   Nombre o título del informe.
-   Fecha y hora de generación.
-   Usuario responsable de su elaboración.
-   Período de análisis.
-   Parámetros de consulta utilizados.
-   Tipo de informe y formato del documento generado.

El sistema permitirá consultar los informes almacenados y descargar nuevamente los documentos, respetando los permisos de acceso establecidos según el rol del usuario.

**Especificación de Requisitos No Funcionales (ISO/IEC 25010:2023)**

-   **RNF01 - Eficiencia de Desempeño (Tiempos de Respuesta y Escalabilidad):**

-   La consulta de eventos sísmicos históricos y la proyección inicial de marcadores en el visor cartográfico principal responderán en un lapso no mayor a 1.5 segundos1.5 segundos en condiciones operativas estándar.
-   Ante picos de demanda derivados de sismos perceptibles en tiempo real, la entrega de la **Alerta Roja de Resguardo** mantendrá un tiempo de respuesta inferior a 800 milisegundos800 milisegundos, sustentando una concurrencia mínima garantizada de 1.000 solicitudes concurrentes por segundo1.000 solicitudes concurrentes por segundo.

-   **RNF02 - Usabilidad y Adaptabilidad Móvil (Responsive Web Design):**

-   Las interfaces públicas críticas (visor cartográfico, Alerta Roja de Resguardo, guías de cultura sísmica, directorio tel: y formulario de reporte ciudadano) operarán íntegramente en pantallas móviles a partir de resoluciones de **360×640 pıxeles, cumpliendo con las pautas de accesibilidad WCAG 2.1 Nivel AA.**

-   **RNF03 - Seguridad y Protección de la Información:**

-   Las transferencias entre cliente y servidor estarán cifradas bajo protocolo **TLS 1.3** (HTTPS obligatorio).
-   Las contraseñas serán procesadas mediante funciones criptográficas unidireccionales (Argon2id o Bcrypt con factor de coste ≥12≥12).
-   Las sesiones autenticadas operarán mediante tokens **JWT** firmados (HMAC-SHA256 o RS256) con expiración máxima de **60 minutos** y listas de revocación en servidor.

-   **RNF04 - Fiabilidad (Disponibilidad Continua y Aislamiento de Fallos):**

-   La plataforma garantizará una disponibilidad operativa no inferior al **99.9%** en régimen ininterrumpido (24/7/365).
-   El módulo de recepción masiva de reportes ciudadanos (Sprint 5) operará con **aislamiento transaccional** respecto al visor cartográfico (Sprint 3) y al motor de emisión de Alertas Rojas (Sprint 6), asegurando que una avalancha de reportes simultáneos (ej. ≥50 reportes por minuto) no interrumpa la difusión de alertas oficiales.

-   **RNF05 - Mantenibilidad y Modularidad de Arquitectura:**

-   El código fuente responderá a una arquitectura desacoplada (Clean Architecture / separación de componentes cliente-servidor).
-   Las operaciones geoespaciales residirán nativamente en **PostgreSQL** con extensión **PostGIS**, optimizando las consultas espaciales mediante índices **R-Tree / GiST**.

-   **RNF06 - Precisión Cartográfica e Integridad Geodésica:**

-   El sistema validará la consistencia geodésica de las geometrías bajo el elipsoide **WGS 84 (EPSG:4326)**, verificando rangos válidos de latitud [−90.0,90.0][−90.0,90.0] y longitud [−180.0,180.0][−180.0,180.0].
-   Los reportes ciudadanos almacenarán obligatoriamente la estimación de error o incertidumbre horizontal del sensor GPS (en metros

-   **RNF07 - Acceso Público sin Fricción en Emergencias (Operabilidad Crítica):**

-   La página de inicio de la plataforma desplegará directamente el visor cartográfico, el estado de alertas en tiempo real, las guías de resguardo, los puntos de evacuación y el directorio de emergencias sin anteponer pantallas de registro ni muros de autenticación. La solicitud de inicio de sesión se presentará únicamente cuando el usuario decida enviar un reporte ciudadano de intensidad (MMI), configurar su seguimiento zonal o acceder a paneles técnicos/administrativos.

la arquitectura del proyecto:

1. Backend: NestJS + TypeORM

2. Base de Datos: PostgreSQL

3. Frontend: Next.js (React)

4. Control de Versiones: Git / GitHub

5. Patrón General: Arquitectura desacoplada Cliente-Servidor mediante API REST.