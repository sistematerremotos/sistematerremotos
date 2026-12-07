import { getStoredToken } from './api';

// Misma URL base que lib/api.ts (se repite porque alli no se exporta)
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export const CLASIFICACIONES = ['Superficial', 'Intermedia', 'Profunda'] as const;

export const COLORES_PROFUNDIDAD: Record<string, string> = {
  Superficial: '#f97316',
  Intermedia: '#eab308',
  Profunda: '#3b82f6',
};

// ------------------------------------------------------------------
// Tipos (reflejan las respuestas del backend)
// ------------------------------------------------------------------

export interface Resumen {
  totalEventos: number;
  magnitudMaxima: number | null;
  magnitudMinima: number | null;
  magnitudPromedio: number | null;
  intervaloPromedioDias: number | null;
}

export interface Profundidad {
  clasificacion: string;
  rango: string;
  totalEventos: number;
}

export interface Frecuencia {
  periodo: string;
  totalEventos: number;
  magnitudPromedio: number | null;
  magnitudMaxima: number | null;
}

export interface FilaMacrodistrito {
  idMacrodistrito: number | null;
  macrodistrito: string;
  totalEventos: number;
  magnitudPromedio: number | null;
  magnitudMaxima: number | null;
  ranking: number | null;
}

export interface Macrodistritos {
  ranking: FilaMacrodistrito[];
  profundidadPorMacrodistrito: Array<{
    macrodistrito: string;
    Superficial: number;
    Intermedia: number;
    Profunda: number;
  }>;
}

export interface Participacion {
  totalReportes: number;
  eventosOficialesAsociados: number;
  porEstado: Array<{ estado: string; totalReportes: number; porcentaje: number }>;
  porMacrodistrito: Array<{ macrodistrito: string; totalReportes: number }>;
  porIntensidad: Array<{ grado: number; numeroRomano: string; nombre: string | null; totalReportes: number }>;
}

export interface Resultados {
  resumen?: Resumen;
  profundidad?: Profundidad[];
  frecuencia?: Frecuencia[];
  macrodistritos?: Macrodistritos;
  participacion?: Participacion;
}

export interface Dashboard {
  resumen: Resumen;
  profundidad: Profundidad[];
  frecuencia: Frecuencia[];
  macrodistritos: Macrodistritos;
  participacion: Participacion;
  generadoEn: string;
}

export interface Comparativo {
  periodoA: { desde: string; hasta: string; resumen: Resumen; profundidad: Profundidad[] };
  periodoB: { desde: string; hasta: string; resumen: Resumen; profundidad: Profundidad[] };
  variaciones: {
    variacionFrecuenciaPorcentaje: number | null;
    variacionMagnitudPromedio: number | null;
  };
  nota: string;
}

export interface Territorios {
  municipios: Array<{ idMunicipio: number; nombre: string; departamento: string }>;
  macrodistritos: Array<{ idMacrodistrito: number; idMunicipio: number; nombre: string }>;
}

export interface InformeFila {
  idInforme: number;
  titulo: string;
  tipoInforme: 'TECNICO' | 'ADMINISTRATIVO' | 'PERIODICO' | 'COMPARATIVO' | 'ESPECIAL' | 'EVALUACION';
  tipoEstadistica: string;
  periodoInicio: string;
  periodoFin: string;
  municipio: string | null;
  macrodistrito: string | null;
  magnitudMin: number | null;
  magnitudMax: number | null;
  clasificacionProfundidad: string | null;
  observaciones: string | null;
  conclusionesTecnicas: string | null;
  recomendaciones: string | null;
  fechaGeneracion: string;
  responsable: string;
  formatos?: string[];
}

export interface DocumentoInforme {
  idDocumento: number;
  formato: string;
  nombreArchivo: string;
  tamanoBytes: number | null;
  fechaGeneracion: string;
  generadoPor: string;
}

// Secciones (gráficos) seleccionables de un informe. Deben coincidir con
// backend/src/modules/estadisticas/secciones-informe.ts. La selección NO se
// guarda en la base de datos: viaja al exportar y solo afecta al documento.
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

/** Texto redactado por el sistema a partir de los resultados (ver interpretacion.util.ts). */
export interface Analisis {
  introduccion: string;
  hallazgos: Partial<Record<SeccionId, string>>;
  secciones: Partial<Record<SeccionId, string>>;
  aviso: string;
}

const ORDEN_HALLAZGOS: SeccionId[] = ['resumen', 'frecuencia', 'profundidad', 'macro_ranking', 'part_estado'];

function hallazgosIncluidos(a: Analisis, incluidas: SeccionId[]): string[] {
  return ORDEN_HALLAZGOS.filter((id) => incluidas.includes(id))
    .map((id) => a.hallazgos[id])
    .filter(Boolean) as string[];
}

/** Resumen ejecutivo = introducción + hallazgos de los gráficos que siguen en el informe. */
export function resumenEjecutivo(a: Analisis, incluidas: SeccionId[]): string {
  return [a.introduccion, ...hallazgosIncluidos(a, incluidas)].join(' ');
}

/** Borrador de conclusiones para que el Sismólogo lo revise y edite. */
export function conclusionesSugeridas(a: Analisis, incluidas: SeccionId[]): string {
  return [...hallazgosIncluidos(a, incluidas), a.aviso].map((l) => `- ${l}`).join('\n');
}

/** Secciones que realmente existen en los resultados de este informe. */
export function seccionesDisponibles(r: Resultados): SeccionId[] {
  const ids: SeccionId[] = [];
  if (r.resumen) ids.push('resumen');
  if (r.frecuencia) ids.push('frecuencia');
  if (r.profundidad) ids.push('profundidad');
  if (r.macrodistritos) ids.push('macro_ranking', 'macro_profundidad');
  if (r.participacion) ids.push('part_estado', 'part_macro', 'part_mmi');
  return SECCIONES_INFORME.map((s) => s.id).filter((id) => ids.includes(id));
}

export interface InformeDetalle extends InformeFila {
  resultados: Resultados;
  documentos: DocumentoInforme[];
  analisis: Analisis;
}

export interface ListadoInformes {
  datos: InformeFila[];
  paginacion: { pagina: number; limite: number; total: number; totalPaginas: number };
}

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

/** Convierte un objeto en query string, omitiendo valores vacios. */
export function aQuery(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, v);
  });
  const texto = qs.toString();
  return texto ? `?${texto}` : '';
}

export function fmt(n: number | null | undefined, decimales = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: decimales });
}

export function fmtBytes(n: number | null | undefined): string {
  if (!n) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Descarga un archivo desde el backend con el token JWT.
 * apiFetch solo sirve para JSON, por eso se usa fetch directo y un Blob.
 */
export async function descargarArchivo(
  endpoint: string,
  metodo: 'GET' | 'POST',
  nombreRespaldo: string,
  cuerpo?: unknown,
): Promise<void> {
  const token = getStoredToken();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  const respuesta = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: metodo,
    headers,
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  });

  if (!respuesta.ok) {
    const data = await respuesta.json().catch(() => ({}));
    const mensaje = Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message || `Error del servidor (${respuesta.status})`;
    throw new Error(mensaje);
  }

  const blob = await respuesta.blob();
  const disposicion = respuesta.headers.get('Content-Disposition') || '';
  const coincidencia = /filename="?([^";]+)"?/.exec(disposicion);
  const nombre = coincidencia ? coincidencia[1] : nombreRespaldo;

  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}
