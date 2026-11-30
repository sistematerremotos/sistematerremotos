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
  tipoInforme: 'TECNICO' | 'ADMINISTRATIVO';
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

export interface InformeDetalle extends InformeFila {
  resultados: Resultados;
  documentos: DocumentoInforme[];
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
): Promise<void> {
  const token = getStoredToken();
  const respuesta = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: metodo,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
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
