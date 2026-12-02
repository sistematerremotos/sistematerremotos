import { SeccionId } from './secciones-informe';

/**
 * Redacta, a partir de los resultados ya calculados, el texto que acompaña a
 * cada gráfico del informe. Es una función pura: no consulta la base de datos
 * ni requiere ningún dato adicional guardado.
 *
 * El lenguaje es descriptivo e histórico; nunca predictivo.
 */

export interface ParametrosAnalisis {
  tipoInforme?: string;
  tipoEstadistica: string;
  periodoInicio: string;
  periodoFin: string;
  municipio?: string | null;
  macrodistrito?: string | null;
  magnitudMin?: number | null;
  magnitudMax?: number | null;
  clasificacionProfundidad?: string | null;
}

export interface Analisis {
  /** Primer párrafo del resumen ejecutivo (período, tipo y filtros). */
  introduccion: string;
  /** Hallazgo principal de cada sección; el resumen y las conclusiones se componen solo con las secciones incluidas. */
  hallazgos: Partial<Record<SeccionId, string>>;
  /** Interpretación que acompaña a cada gráfico. */
  secciones: Partial<Record<SeccionId, string>>;
  /** Aviso que cierra las conclusiones (análisis histórico, no predictivo). */
  aviso: string;
}

/** Orden en que los hallazgos aparecen en el resumen y en las conclusiones. */
const ORDEN_HALLAZGOS: SeccionId[] = ['resumen', 'frecuencia', 'profundidad', 'macro_ranking', 'part_estado'];

export const AVISO_NO_PREDICTIVO =
  'El análisis es descriptivo e histórico; no constituye una predicción de futuros terremotos.';

/**
 * Por debajo de este número de registros, porcentajes, rankings y promedios son
 * poco informativos: se redacta describiendo el dato, sin hablar de "patrones".
 */
export const MUESTRA_MINIMA = 10;

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// ------------------------------------------------------------------
// Formato
// ------------------------------------------------------------------

/** Número con coma decimal y sin ceros sobrantes (2,5 · 10 · 0,75). */
function num(v: number | null | undefined, decimales = 2): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
  let s = Number(v).toFixed(decimales);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s.replace('.', ',');
}

function pct(parte: number, total: number): string {
  return total > 0 ? `${num((parte * 100) / total, 1)} %` : '-';
}

function pl(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

function etiquetaPeriodo(periodo: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  return m ? `${MESES[Number(m[2]) - 1] ?? m[2]} de ${m[1]}` : periodo;
}

function fechaLarga(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------
// Frases reutilizables (secciones, resumen ejecutivo y conclusiones)
// ------------------------------------------------------------------

function fraseTotales(s: any): string | null {
  if (!s) return null;
  if (!s.totalEventos) {
    return 'No se registraron eventos oficiales publicados en el período y con los filtros seleccionados.';
  }
  if (s.totalEventos === 1 || s.magnitudMinima === s.magnitudMaxima) {
    return `Se registró${s.totalEventos === 1 ? '' : 'ron'} ${pl(s.totalEventos, 'evento oficial publicado', 'eventos oficiales publicados')} con magnitud ${num(s.magnitudMaxima)}.`;
  }
  return (
    `Se registraron ${pl(s.totalEventos, 'evento oficial publicado', 'eventos oficiales publicados')}, ` +
    `con magnitudes entre ${num(s.magnitudMinima)} y ${num(s.magnitudMaxima)} y un promedio de ${num(s.magnitudPromedio)}.`
  );
}

function fraseMacroLider(m: any): string | null {
  const ranking: any[] = m?.ranking ?? [];
  const total = suma(ranking.map((x) => x.totalEventos));
  if (!total) return null;
  const tope = ranking.filter((x) => x.idMacrodistrito !== null && x.ranking === 1 && x.totalEventos > 0);
  if (!tope.length) return null;
  const n = tope[0].totalEventos;
  if (total < MUESTRA_MINIMA) {
    return (
      `${tope.map((x) => x.macrodistrito).join(' y ')} ${tope.length === 1 ? 'registra' : 'registran'} ` +
      `${pl(n, 'evento', 'eventos')} de ${total} en el período; con una muestra tan reducida no corresponde hablar de concentración territorial.`
    );
  }
  if (tope.length === 1) {
    return `${tope[0].macrodistrito} concentra la mayor cantidad de eventos (${n}, equivalente al ${pct(n, total)} del total).`;
  }
  return `${tope.map((x) => x.macrodistrito).join(' y ')} comparten el primer lugar con ${pl(n, 'evento', 'eventos')} cada uno.`;
}

function fraseProfLider(p: any[] | undefined): string | null {
  if (!p?.length) return null;
  const total = suma(p.map((x) => x.totalEventos));
  if (!total) return null;
  const max = Math.max(...p.map((x) => x.totalEventos));
  const lideres = p.filter((x) => x.totalEventos === max);
  if (lideres.length > 1) {
    return `Los eventos se reparten por igual entre las profundidades ${lideres
      .map((x) => x.clasificacion.toLowerCase())
      .join(' y ')} (${pl(max, 'evento', 'eventos')} en cada una).`;
  }
  const l = lideres[0];
  return `Predominan los eventos de profundidad ${l.clasificacion.toLowerCase()} (${l.rango}): ${max} de ${total} (${pct(max, total)}).`;
}

function fraseMesPico(f: any[] | undefined): string | null {
  if (!f || f.length < 2) return null;
  const max = Math.max(...f.map((x) => x.totalEventos));
  if (f.every((x) => x.totalEventos === max)) {
    return `La actividad fue uniforme: ${pl(max, 'evento', 'eventos')} en cada uno de los ${f.length} meses con registros.`;
  }
  const pico = f.reduce((a, b) => (b.totalEventos > a.totalEventos ? b : a));
  return `El mes de mayor actividad fue ${etiquetaPeriodo(pico.periodo)}, con ${pl(pico.totalEventos, 'evento', 'eventos')} (magnitud máxima ${num(pico.magnitudMaxima)}).`;
}

function fraseParticipacion(p: any): string | null {
  if (!p) return null;
  if (!p.totalReportes) return 'No se recibieron reportes ciudadanos en el período seleccionado.';
  return (
    `Se recibieron ${pl(p.totalReportes, 'reporte ciudadano', 'reportes ciudadanos')}` +
    (p.eventosOficialesAsociados > 0
      ? `, vinculados en conjunto a ${pl(p.eventosOficialesAsociados, 'evento oficial publicado', 'eventos oficiales publicados')}.`
      : ', ninguno vinculado a un evento oficial publicado.')
  );
}

// ------------------------------------------------------------------
// Texto por sección
// ------------------------------------------------------------------

function textoResumen(s: any): string {
  const base = fraseTotales(s) as string;
  if (!s?.totalEventos) return base;
  const partes = [base];
  if (s.intervaloPromedioDias !== null && s.intervaloPromedioDias !== undefined) {
    partes.push(`Entre eventos consecutivos transcurrieron, en promedio, ${num(s.intervaloPromedioDias, 1)} días.`);
  }
  if (s.magnitudMaxima !== null && s.magnitudMaxima < 3) {
    partes.push('Todos los eventos fueron de magnitud inferior a 3,0, rango que habitualmente no es percibido por la población.');
  } else if (s.magnitudMaxima !== null && s.magnitudMaxima >= 5) {
    partes.push(`El evento de mayor magnitud (${num(s.magnitudMaxima)}) alcanzó la categoría moderada o superior.`);
  }
  return partes.join(' ');
}

function textoFrecuencia(f: any[]): string {
  if (!f?.length) return 'No hay eventos para calcular la frecuencia en el período seleccionado.';
  const total = suma(f.map((x) => x.totalEventos));
  const partes = [
    f.length === 1
      ? `Toda la actividad (${pl(total, 'evento', 'eventos')}) se concentró en ${etiquetaPeriodo(f[0].periodo)}.`
      : `Los ${pl(total, 'evento', 'eventos')} se distribuyeron en ${f.length} meses con actividad, con un promedio de ${num(total / f.length, 1)} eventos por mes.`,
  ];
  const pico = fraseMesPico(f);
  if (pico) partes.push(pico);
  partes.push('Los meses sin eventos no se muestran en el gráfico.');
  return partes.join(' ');
}

function textoProfundidad(p: any[]): string {
  const lider = fraseProfLider(p);
  if (!lider) return 'No hay eventos para clasificar por profundidad en el período seleccionado.';
  const total = suma(p.map((x) => x.totalEventos));
  const max = Math.max(...p.map((x) => x.totalEventos));
  const lideres = p.filter((x) => x.totalEventos === max);
  const partes = [lider];
  if (lideres.length === 1 && total > 0) {
    if (lideres[0].clasificacion === 'Superficial') {
      partes.push('A igual magnitud, los sismos superficiales suelen percibirse con mayor intensidad en la superficie.');
    } else if (lideres[0].clasificacion === 'Profunda') {
      partes.push('Los sismos profundos pierden energía antes de llegar a la superficie, por lo que suelen percibirse con menor intensidad.');
    }
  }
  return partes.join(' ');
}

function textoMacroRanking(m: any): string {
  const ranking: any[] = m?.ranking ?? [];
  const total = suma(ranking.map((x) => x.totalEventos));
  if (!total) return 'No hay eventos para distribuir por macrodistrito en el período seleccionado.';

  const asignados = ranking.filter((x) => x.idMacrodistrito !== null);
  const sin = ranking.find((x) => x.idMacrodistrito === null)?.totalEventos ?? 0;
  const partes: string[] = [];

  const lider = fraseMacroLider(m);
  if (lider) {
    partes.push(lider);
    const siguientes = asignados
      .filter((x) => x.ranking !== null && x.ranking > 1 && x.totalEventos > 0)
      .slice(0, 2);
    if (siguientes.length && total >= MUESTRA_MINIMA) {
      partes.push(`Siguen en el ranking: ${siguientes.map((x) => `${x.macrodistrito} (${x.totalEventos})`).join(' y ')}.`);
    }
    const sinEventos = asignados.filter((x) => x.totalEventos === 0).length;
    if (sinEventos > 0) {
      partes.push(`${pl(sinEventos, 'macrodistrito no registró', 'macrodistritos no registraron')} eventos en el período.`);
    }
  }
  if (sin > 0) {
    partes.push(
      `${pl(sin, 'evento', 'eventos')} (${pct(sin, total)}) no tiene${sin === 1 ? '' : 'n'} macrodistrito asignado, por ejemplo por ubicarse fuera del radio urbano.`,
    );
  }
  return partes.join(' ');
}

function textoMacroProfundidad(m: any): string {
  const filas: any[] = m?.profundidadPorMacrodistrito ?? [];
  const sup = suma(filas.map((x) => x.Superficial ?? 0));
  const inter = suma(filas.map((x) => x.Intermedia ?? 0));
  const prof = suma(filas.map((x) => x.Profunda ?? 0));
  if (sup + inter + prof === 0) return 'No hay eventos para clasificar por profundidad en el período seleccionado.';

  const partes = [
    `En conjunto se contabilizan ${pl(sup, 'evento superficial', 'eventos superficiales')}, ` +
      `${pl(inter, 'intermedio', 'intermedios')} y ${pl(prof, 'profundo', 'profundos')}.`,
  ];
  const conSuperficiales = filas.filter((x) => (x.Superficial ?? 0) > 0);
  if (conSuperficiales.length) {
    const top = conSuperficiales.reduce((a, b) => (b.Superficial > a.Superficial ? b : a));
    partes.push(`El macrodistrito con más eventos superficiales es ${top.macrodistrito} (${top.Superficial}).`);
  }
  return partes.join(' ');
}

function textoPartEstado(p: any): string {
  const base = fraseParticipacion(p) as string;
  if (!p?.totalReportes) return base;
  const estados: any[] = p.porEstado ?? [];
  const cant = (nombre: string) =>
    estados.find((e) => String(e.estado).toLowerCase().startsWith(nombre))?.totalReportes ?? 0;
  const pendientes = cant('pendiente');
  const validados = cant('validad');
  const rechazados = cant('rechazad');
  const partes = [base];
  partes.push(
    `Estado de revisión: ${pl(validados, 'validado', 'validados')}, ${pl(pendientes, 'pendiente', 'pendientes')} ` +
      `y ${pl(rechazados, 'rechazado', 'rechazados')}.`,
  );
  if (validados === 0) {
    partes.push('Mientras no estén validados, estos reportes no deben tomarse como confirmación independiente de actividad sísmica.');
  }
  return partes.join(' ');
}

function textoPartMacro(p: any): string {
  if (!p?.totalReportes) return 'No se recibieron reportes ciudadanos en el período seleccionado.';
  const filas: any[] = p.porMacrodistrito ?? [];
  if (!filas.length) return 'Los reportes recibidos no tienen macrodistrito asociado.';
  const top = filas[0]; // la consulta ya viene ordenada de mayor a menor
  if (p.totalReportes < MUESTRA_MINIMA) {
    const lista = filas.map((x) => `${x.macrodistrito} (${x.totalReportes})`).join(', ');
    return `Reportes por macrodistrito: ${lista}. Con tan pocos reportes la distribución es solo descriptiva y no permite identificar zonas de mayor percepción.`;
  }
  return (
    `${top.macrodistrito} registra la mayor cantidad de reportes (${top.totalReportes}, ${pct(top.totalReportes, p.totalReportes)}). ` +
    `Los reportes provienen de ${pl(filas.length, 'macrodistrito', 'macrodistritos')}.`
  );
}

function textoPartMmi(p: any): string {
  if (!p?.totalReportes) return 'No se recibieron reportes ciudadanos en el período seleccionado.';
  const filas: any[] = p.porIntensidad ?? [];
  if (!filas.length) return 'Los reportes recibidos no tienen intensidad asociada.';
  const total = suma(filas.map((x) => x.totalReportes));
  const etiqueta = (x: any) => `${x.numeroRomano}${x.nombre ? ` (${x.nombre})` : ''}`;
  const ordenadas = [...filas].sort((a, b) => a.grado - b.grado);
  const min = ordenadas[0];
  const max = ordenadas[ordenadas.length - 1];

  const partes: string[] = [];
  if (min.grado === max.grado) {
    partes.push(`Todos los reportes (${total}) indican intensidad ${etiqueta(min)}.`);
  } else {
    partes.push(`Las intensidades reportadas van de ${etiqueta(min)} a ${etiqueta(max)} en la escala MMI.`);
    const tope = Math.max(...filas.map((x) => x.totalReportes));
    const modales = filas.filter((x) => x.totalReportes === tope);
    if (total >= MUESTRA_MINIMA && modales.length === 1) {
      partes.push(`La más frecuente fue ${etiqueta(modales[0])}, con ${pl(tope, 'reporte', 'reportes')} (${pct(tope, total)}).`);
    } else if (total < MUESTRA_MINIMA) {
      partes.push(`Con solo ${pl(total, 'reporte', 'reportes')} no se puede hablar de una intensidad predominante.`);
    } else {
      partes.push(`Hay empate entre ${modales.map(etiqueta).join(' y ')} (${pl(tope, 'reporte', 'reportes')} cada una).`);
    }
  }
  partes.push(
    'La intensidad MMI describe cómo se sintió el sismo en cada lugar; no equivale a la magnitud ni sustituye mediciones instrumentales.',
  );
  return partes.join(' ');
}

// ------------------------------------------------------------------
// Resumen ejecutivo y conclusiones
// ------------------------------------------------------------------

const OBJETO: Record<string, string> = {
  GENERAL: 'la actividad sísmica oficial y la participación ciudadana',
  ACTIVIDAD: 'la frecuencia de la actividad sísmica oficial',
  PROFUNDIDAD: 'la distribución de la profundidad focal de los eventos',
  MACRODISTRITO: 'la distribución de los eventos por macrodistrito',
  PARTICIPACION: 'la participación ciudadana (reportes de intensidad MMI)',
};

function filtrosTexto(p: ParametrosAnalisis): string[] {
  const f: string[] = [];
  if (p.municipio) f.push(`municipio ${p.municipio}`);
  if (p.macrodistrito) f.push(`macrodistrito ${p.macrodistrito}`);
  const min = p.magnitudMin ?? null;
  const max = p.magnitudMax ?? null;
  if (min !== null && max !== null) f.push(`magnitud entre ${num(min)} y ${num(max)}`);
  else if (min !== null) f.push(`magnitud de ${num(min)} o más`);
  else if (max !== null) f.push(`magnitud de hasta ${num(max)}`);
  if (p.clasificacionProfundidad) f.push(`profundidad ${p.clasificacionProfundidad.toLowerCase()}`);
  return f;
}

function introduccion(p: ParametrosAnalisis): string {
  const tipo = p.tipoInforme === 'TECNICO' ? 'técnico' : 'administrativo';
  const filtros = filtrosTexto(p);
  return (
    `El presente informe ${tipo} analiza ${OBJETO[p.tipoEstadistica] ?? OBJETO.GENERAL} entre el ` +
    `${fechaLarga(p.periodoInicio)} y el ${fechaLarga(p.periodoFin)}` +
    (filtros.length ? `, con los filtros: ${filtros.join('; ')}.` : ', sin filtros adicionales.')
  );
}

function hallazgos(r: any): Partial<Record<SeccionId, string>> {
  const h: Partial<Record<SeccionId, string>> = {};
  const poner = (id: SeccionId, texto: string | null) => {
    if (texto) h[id] = texto;
  };
  poner('resumen', fraseTotales(r.resumen));
  poner('frecuencia', fraseMesPico(r.frecuencia));
  poner('profundidad', fraseProfLider(r.profundidad));
  poner('macro_ranking', fraseMacroLider(r.macrodistritos));
  poner('part_estado', fraseParticipacion(r.participacion));
  return h;
}

/** Hallazgos de las secciones incluidas (todas si `incluidas` es undefined), en orden. */
function hallazgosIncluidos(a: Analisis, incluidas?: string[]): string[] {
  return ORDEN_HALLAZGOS.filter((id) => !incluidas || incluidas.includes(id))
    .map((id) => a.hallazgos[id])
    .filter(Boolean) as string[];
}

// ------------------------------------------------------------------
// API pública
// ------------------------------------------------------------------

export function construirAnalisis(params: ParametrosAnalisis, r: any): Analisis {
  const secciones: Partial<Record<SeccionId, string>> = {};
  if (r.resumen) secciones.resumen = textoResumen(r.resumen);
  if (r.frecuencia) secciones.frecuencia = textoFrecuencia(r.frecuencia);
  if (r.profundidad) secciones.profundidad = textoProfundidad(r.profundidad);
  if (r.macrodistritos) {
    secciones.macro_ranking = textoMacroRanking(r.macrodistritos);
    secciones.macro_profundidad = textoMacroProfundidad(r.macrodistritos);
  }
  if (r.participacion) {
    secciones.part_estado = textoPartEstado(r.participacion);
    secciones.part_macro = textoPartMacro(r.participacion);
    secciones.part_mmi = textoPartMmi(r.participacion);
  }
  return { introduccion: introduccion(params), hallazgos: hallazgos(r), secciones, aviso: AVISO_NO_PREDICTIVO };
}

/** Resumen ejecutivo = introducción + hallazgos de los gráficos que siguen en el informe. */
export function componerResumenEjecutivo(a: Analisis, incluidas?: string[]): string {
  return [a.introduccion, ...hallazgosIncluidos(a, incluidas)].join(' ');
}

/** Borrador de conclusiones (el Sismólogo lo revisa y edita antes de guardarlo). */
export function componerConclusionesSugeridas(a: Analisis, incluidas?: string[]): string {
  const lineas = hallazgosIncluidos(a, incluidas);
  lineas.push(AVISO_NO_PREDICTIVO);
  return lineas.map((l) => `- ${l}`).join('\n');
}
