/**
 * Catálogo de secciones (cajas con gráfico + tabla) que componen un informe.
 *
 * La selección de secciones NO se guarda en la base de datos: viaja desde la
 * pantalla de informes al momento de exportar, y solo condiciona el documento
 * generado (PDF / CSV / XLSX). Por eso no requiere ninguna migración.
 */
export const SECCIONES_INFORME = [
  { id: 'resumen', titulo: 'Indicadores generales' },
  { id: 'frecuencia', titulo: 'Frecuencia de eventos por período' },
  { id: 'profundidad', titulo: 'Distribución por profundidad focal' },
  { id: 'macro_ranking', titulo: 'Eventos por macrodistrito (ranking)' },
  { id: 'macro_profundidad', titulo: 'Profundidad focal por macrodistrito' },
  { id: 'part_estado', titulo: 'Participación ciudadana: reportes por estado' },
  { id: 'part_macro', titulo: 'Reportes ciudadanos por macrodistrito' },
  { id: 'part_mmi', titulo: 'Reportes por intensidad percibida (MMI)' },
] as const;

export type SeccionId = (typeof SECCIONES_INFORME)[number]['id'];

export const SECCIONES_IDS: string[] = SECCIONES_INFORME.map((s) => s.id);
