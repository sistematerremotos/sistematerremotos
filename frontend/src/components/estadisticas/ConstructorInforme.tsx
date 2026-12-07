'use client';

import React from 'react';
import { Plus, X } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { BarraApilada, BarrasHorizontales, Columnas, Dona, SinDatos } from './Graficos';
import {
  Analisis,
  CLASIFICACIONES,
  COLORES_PROFUNDIDAD,
  Resultados,
  SECCIONES_INFORME,
  SeccionId,
  fmt,
  resumenEjecutivo,
  seccionesDisponibles,
} from '../../lib/estadisticas';

export interface CabeceraInforme {
  titulo: string;
  tipoInforme: 'TECNICO' | 'ADMINISTRATIVO' | 'PERIODICO' | 'COMPARATIVO' | 'ESPECIAL' | 'EVALUACION';
  periodo: string;
  responsable?: string;
  filtros: string[];
}

export interface TextosInforme {
  observaciones?: string | null;
  conclusionesTecnicas?: string | null;
  recomendaciones?: string | null;
}

export type TipoGrafica = 'BARRAS_VERTICALES' | 'BARRAS_HORIZONTALES' | 'DONA' | 'CIRCULAR' | 'LINEAS' | 'BARRAS_APILADAS';

export const GRAFICAS_POR_SECCION: Partial<Record<SeccionId, TipoGrafica[]>> = {
  frecuencia: ['LINEAS', 'BARRAS_VERTICALES', 'BARRAS_HORIZONTALES'],
  profundidad: ['DONA', 'CIRCULAR', 'BARRAS_HORIZONTALES', 'BARRAS_VERTICALES'],
  macro_ranking: ['BARRAS_HORIZONTALES', 'BARRAS_VERTICALES', 'DONA', 'CIRCULAR'],
  macro_profundidad: ['BARRAS_APILADAS'],
  part_estado: ['BARRAS_HORIZONTALES', 'BARRAS_VERTICALES', 'DONA', 'CIRCULAR'],
  part_macro: ['BARRAS_HORIZONTALES', 'BARRAS_VERTICALES', 'DONA', 'CIRCULAR'],
  part_mmi: ['BARRAS_VERTICALES', 'BARRAS_HORIZONTALES', 'DONA', 'CIRCULAR'],
};

export const GRAFICA_PREDETERMINADA: Partial<Record<SeccionId, TipoGrafica>> = {
  frecuencia: 'BARRAS_VERTICALES', profundidad: 'DONA', macro_ranking: 'BARRAS_HORIZONTALES',
  macro_profundidad: 'BARRAS_APILADAS', part_estado: 'BARRAS_HORIZONTALES', part_macro: 'BARRAS_HORIZONTALES', part_mmi: 'BARRAS_VERTICALES',
};

interface Props {
  resultados: Resultados;
  analisis: Analisis;
  /** Secciones (gráficos) incluidas en el informe. */
  seleccion: SeccionId[];
  onSeleccion: (seleccion: SeccionId[]) => void;
  cabecera: CabeceraInforme;
  textos: TextosInforme;
  conclusionesPorSeccion: Partial<Record<SeccionId, string>>;
  onConclusionesPorSeccion: (id: SeccionId, texto: string) => void;
  graficasPorSeccion: Partial<Record<SeccionId, TipoGrafica>>;
  onGraficaPorSeccion: (id: SeccionId, tipo: TipoGrafica) => void;
  /** Botones adicionales en la barra superior (p. ej. "Guardar informe"). */
  acciones?: React.ReactNode;
  soloLectura?: boolean;
}

const ETIQUETAS_TIPO_INFORME: Record<CabeceraInforme['tipoInforme'], string> = {
  TECNICO: 'técnico',
  ADMINISTRATIVO: 'administrativo',
  PERIODICO: 'periódico',
  COMPARATIVO: 'comparativo',
  ESPECIAL: 'especial',
  EVALUACION: 'de evaluación',
};

const tituloDe = (id: SeccionId) => SECCIONES_INFORME.find((s) => s.id === id)?.titulo ?? id;

// ------------------------------------------------------------------
// Cuerpo de cada gráfico (se reutiliza en la caja y en la vista previa)
// ------------------------------------------------------------------

function Dato({ etiqueta, valor, acento = false }: { etiqueta: string; valor: string; acento?: boolean }) {
  return (
    <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-3">
      <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider block">{etiqueta}</span>
      <div className={`text-xl font-extrabold ${acento ? 'text-orange-600' : 'text-zinc-900'}`}>{valor}</div>
    </div>
  );
}

function GraficoCircular({ datos }: { datos: Array<{ etiqueta: string; valor: number; color: string }> }) {
  const total = datos.reduce((s, d) => s + d.valor, 0);
  let acumulado = 0;
  const colores = ['#f97316', '#eab308', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#64748b'];
  return <div className="flex items-center gap-4"><svg viewBox="0 0 120 120" className="w-40 h-40 shrink-0" role="img" aria-label="Gráfica circular">
    {total > 0 && datos.filter((d) => d.valor > 0).length === 1 ? <circle cx="60" cy="60" r="54" fill={datos.find((d) => d.valor > 0)?.color || colores[0]} /> : null}
    {total > 0 && datos.filter((d) => d.valor > 0).length > 1 && datos.filter((d) => d.valor > 0).map((d, i) => {
      const inicio = (acumulado / total) * Math.PI * 2 - Math.PI / 2;
      acumulado += d.valor;
      const fin = (acumulado / total) * Math.PI * 2 - Math.PI / 2;
      const x1 = 60 + 54 * Math.cos(inicio), y1 = 60 + 54 * Math.sin(inicio);
      const x2 = 60 + 54 * Math.cos(fin), y2 = 60 + 54 * Math.sin(fin);
      const grande = fin - inicio > Math.PI ? 1 : 0;
      return <path key={d.etiqueta} d={`M 60 60 L ${x1} ${y1} A 54 54 0 ${grande} 1 ${x2} ${y2} Z`} fill={d.color || colores[i % colores.length]} />;
    })}
  </svg><ul className="space-y-1 text-xs">{datos.map((d, i) => <li key={d.etiqueta} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: d.color || colores[i % colores.length] }} />{d.etiqueta}: <b>{d.valor}</b></li>)}</ul></div>;
}

function GraficoLineas({ datos }: { datos: Array<{ etiqueta: string; valor: number }> }) {
  const max = Math.max(...datos.map((d) => d.valor), 1);
  const puntos = datos.map((d, i) => `${12 + (i * 276) / Math.max(datos.length - 1, 1)},${104 - (d.valor / max) * 82}`).join(' ');
  return <div className="overflow-x-auto"><svg viewBox="0 0 300 130" className="w-full min-w-[260px]" role="img" aria-label="Gráfica de líneas"><line x1="12" y1="106" x2="288" y2="106" stroke="#d4d4d8"/><polyline points={puntos} fill="none" stroke="#f97316" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>{datos.map((d, i) => { const x = 12 + (i * 276) / Math.max(datos.length - 1, 1); const y = 104 - (d.valor / max) * 82; return <g key={d.etiqueta}><circle cx={x} cy={y} r="3.5" fill="#f97316"/><text x={x} y="122" fontSize="8" textAnchor="middle" fill="#71717a">{d.etiqueta.slice(0, 9)}</text></g>; })}</svg></div>;
}

function CuerpoSeccion({ id, r, tipoGrafica }: { id: SeccionId; r: Resultados; tipoGrafica?: TipoGrafica }) {
  switch (id) {
    case 'resumen': {
      const s = r.resumen;
      if (!s) return null;
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Dato etiqueta="Eventos publicados" valor={fmt(s.totalEventos, 0)} acento />
          <Dato etiqueta="Magnitud máxima" valor={fmt(s.magnitudMaxima)} />
          <Dato etiqueta="Magnitud mínima" valor={fmt(s.magnitudMinima)} />
          <Dato etiqueta="Magnitud promedio" valor={fmt(s.magnitudPromedio)} />
          <Dato
            etiqueta="Intervalo promedio"
            valor={s.intervaloPromedioDias === null ? '—' : `${fmt(s.intervaloPromedioDias, 1)} d`}
          />
        </div>
      );
    }

    case 'frecuencia': {
      const f = r.frecuencia ?? [];
      if (f.length === 0) return <SinDatos />;
      const datos = f.map((x) => ({ etiqueta: x.periodo, valor: x.totalEventos, titulo: `${x.periodo}: ${x.totalEventos} eventos` }));
      return tipoGrafica === 'LINEAS' ? <GraficoLineas datos={datos} /> : tipoGrafica === 'BARRAS_HORIZONTALES' ? <BarrasHorizontales datos={datos} /> : <Columnas datos={datos} />;
    }

    case 'profundidad': {
      const p = r.profundidad ?? [];
      const total = p.reduce((s, x) => s + x.totalEventos, 0);
      if (total === 0) return <SinDatos />;
      const datos = p.map((x) => ({ etiqueta: `${x.clasificacion} (${x.rango})`, valor: x.totalEventos, extra: `${fmt((x.totalEventos * 100) / total, 1)}%`, color: COLORES_PROFUNDIDAD[x.clasificacion] ?? '#a1a1aa' }));
      if (tipoGrafica === 'BARRAS_HORIZONTALES') return <BarrasHorizontales datos={datos} />;
      if (tipoGrafica === 'BARRAS_VERTICALES') return <Columnas datos={datos} />;
      if (tipoGrafica === 'CIRCULAR') return <GraficoCircular datos={datos} />;
      return <div className="flex items-center gap-6"><Dona datos={datos.map(({ etiqueta, valor, color }) => ({ etiqueta, valor, color }))} /><ul className="space-y-2 text-sm">{datos.map((d) => <li key={d.etiqueta} className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ backgroundColor: d.color }} />{d.etiqueta}: <b>{d.valor}</b> ({d.extra})</li>)}</ul></div>;
    }

    case 'macro_ranking': {
      const m = r.macrodistritos;
      if (!m || !m.ranking.some((x) => x.totalEventos > 0)) return <SinDatos />;
      return (
        <>
          {tipoGrafica === 'BARRAS_VERTICALES' ? <Columnas datos={m.ranking.map((x) => ({ etiqueta: x.macrodistrito, valor: x.totalEventos }))} /> : tipoGrafica === 'DONA' ? <Dona datos={m.ranking.map((x, i) => ({ etiqueta: x.macrodistrito, valor: x.totalEventos, color: ['#f97316', '#eab308', '#3b82f6', '#10b981', '#8b5cf6'][i % 5] }))} /> : tipoGrafica === 'CIRCULAR' ? <GraficoCircular datos={m.ranking.map((x, i) => ({ etiqueta: x.macrodistrito, valor: x.totalEventos, color: ['#f97316', '#eab308', '#3b82f6', '#10b981', '#8b5cf6'][i % 5] }))} /> : <BarrasHorizontales datos={m.ranking.map((x) => ({ etiqueta: x.ranking ? `${x.ranking}. ${x.macrodistrito}` : x.macrodistrito, valor: x.totalEventos, tenue: x.idMacrodistrito === null }))} />}
          <div className="overflow-x-auto mt-5">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  <th className="p-2">#</th>
                  <th className="p-2">Macrodistrito</th>
                  <th className="p-2 text-right">Eventos</th>
                  <th className="p-2 text-right">Mag. prom.</th>
                  <th className="p-2 text-right">Mag. máx.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {m.ranking.map((x) => (
                  <tr key={x.macrodistrito}>
                    <td className="p-2 text-zinc-500">{x.ranking ?? '—'}</td>
                    <td className="p-2 font-medium text-zinc-900">{x.macrodistrito}</td>
                    <td className="p-2 text-right">{x.totalEventos}</td>
                    <td className="p-2 text-right text-zinc-600">{fmt(x.magnitudPromedio)}</td>
                    <td className="p-2 text-right text-zinc-600">{fmt(x.magnitudMaxima)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      );
    }

    case 'macro_profundidad': {
      const m = r.macrodistritos;
      if (!m || !m.ranking.some((x) => x.totalEventos > 0)) return <SinDatos />;
      return (
        <>
          <div className="flex flex-wrap gap-4 mb-4 text-xs text-zinc-600">
            {CLASIFICACIONES.map((c) => (
              <span key={c} className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: COLORES_PROFUNDIDAD[c] }} />
                {c}
              </span>
            ))}
          </div>
          <BarraApilada
            filas={m.profundidadPorMacrodistrito.map((f) => ({
              etiqueta: f.macrodistrito,
              valores: { Superficial: f.Superficial, Intermedia: f.Intermedia, Profunda: f.Profunda },
            }))}
            claves={CLASIFICACIONES}
            colores={COLORES_PROFUNDIDAD}
          />
        </>
      );
    }

    case 'part_estado': {
      const p = r.participacion;
      if (!p) return null;
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Dato etiqueta="Reportes ciudadanos" valor={fmt(p.totalReportes, 0)} acento />
            <Dato etiqueta="Eventos oficiales asociados" valor={fmt(p.eventosOficialesAsociados, 0)} />
          </div>
          {p.totalReportes === 0 ? (
            <SinDatos texto="Aún no hay reportes ciudadanos en el período seleccionado." />
          ) : (
            tipoGrafica === 'BARRAS_VERTICALES' ? <Columnas datos={p.porEstado.map((e) => ({ etiqueta: e.estado, valor: e.totalReportes }))} /> : tipoGrafica === 'DONA' ? <Dona datos={p.porEstado.map((e, i) => ({ etiqueta: e.estado, valor: e.totalReportes, color: ['#f97316', '#eab308', '#3b82f6', '#10b981'][i % 4] }))} /> : tipoGrafica === 'CIRCULAR' ? <GraficoCircular datos={p.porEstado.map((e, i) => ({ etiqueta: e.estado, valor: e.totalReportes, color: ['#f97316', '#eab308', '#3b82f6', '#10b981'][i % 4] }))} /> : <BarrasHorizontales datos={p.porEstado.map((e) => ({ etiqueta: e.estado, valor: e.totalReportes, extra: `${fmt(e.porcentaje, 1)}%` }))} />
          )}
        </div>
      );
    }

    case 'part_macro': {
      const p = r.participacion;
      if (!p || p.totalReportes === 0 || p.porMacrodistrito.length === 0) {
        return <SinDatos texto="Aún no hay reportes ciudadanos en el período seleccionado." />;
      }
      const datos = p.porMacrodistrito.map((m) => ({ etiqueta: m.macrodistrito, valor: m.totalReportes }));
      return tipoGrafica === 'BARRAS_VERTICALES' ? <Columnas datos={datos} /> : tipoGrafica === 'DONA' ? <Dona datos={datos.map((d, i) => ({ ...d, color: ['#f97316', '#eab308', '#3b82f6', '#10b981'][i % 4] }))} /> : tipoGrafica === 'CIRCULAR' ? <GraficoCircular datos={datos.map((d, i) => ({ ...d, color: ['#f97316', '#eab308', '#3b82f6', '#10b981'][i % 4] }))} /> : <BarrasHorizontales datos={datos} />;
    }

    case 'part_mmi': {
      const p = r.participacion;
      if (!p || p.totalReportes === 0 || p.porIntensidad.length === 0) {
        return <SinDatos texto="Aún no hay reportes ciudadanos en el período seleccionado." />;
      }
      const datos = p.porIntensidad.map((i) => ({ etiqueta: i.numeroRomano, valor: i.totalReportes, titulo: `Grado ${i.grado} (${i.numeroRomano}): ${i.totalReportes} reportes` }));
      return tipoGrafica === 'BARRAS_HORIZONTALES' ? <BarrasHorizontales datos={datos} /> : tipoGrafica === 'DONA' ? <Dona datos={datos.map((d, i) => ({ etiqueta: d.etiqueta, valor: d.valor, color: ['#f97316', '#eab308', '#3b82f6', '#10b981'][i % 4] }))} /> : tipoGrafica === 'CIRCULAR' ? <GraficoCircular datos={datos.map((d, i) => ({ etiqueta: d.etiqueta, valor: d.valor, color: ['#f97316', '#eab308', '#3b82f6', '#10b981'][i % 4] }))} /> : <Columnas alto={150} datos={datos} />;
    }

    default:
      return null;
  }
}

function Interpretacion({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p className="mt-4 text-xs text-zinc-600 leading-relaxed border-t border-zinc-100 pt-3">
      <span className="font-semibold text-zinc-700">Interpretación: </span>
      <span className="italic">{texto}</span>
    </p>
  );
}

// ------------------------------------------------------------------
// Constructor
// ------------------------------------------------------------------

export function ConstructorInforme({ resultados, analisis, seleccion, onSeleccion, cabecera, textos, conclusionesPorSeccion, onConclusionesPorSeccion, graficasPorSeccion, onGraficaPorSeccion, acciones, soloLectura = false }: Props) {
  const disponibles = seccionesDisponibles(resultados);
  const incluidas = disponibles.filter((id) => seleccion.includes(id));

  const alternar = (id: SeccionId) =>
    onSeleccion(seleccion.includes(id) ? seleccion.filter((x) => x !== id) : [...seleccion, id]);

  const textosPresentes = (
    [
      ['Observaciones', textos.observaciones],
      ['Conclusiones técnicas', textos.conclusionesTecnicas],
      ['Recomendaciones', textos.recomendaciones],
    ] as const
  ).filter(([, v]) => v && v.trim());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Construya su informe</h2>
          <p className="text-sm text-zinc-500">
            <span className="font-semibold text-zinc-800">
              {incluidas.length} de {disponibles.length}
            </span>{' '}
            gráficos incluidos. Añada o quite gráficos y revise el resultado en la vista previa.
          </p>
        </div>
        {!soloLectura && <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="text-xs"
            disabled={incluidas.length === disponibles.length}
            onClick={() => onSeleccion(disponibles)}
          >
            Incluir todos
          </Button>
          <Button
            type="button"
            variant="outline"
            className="text-xs"
            disabled={incluidas.length === 0}
            onClick={() => onSeleccion([])}
          >
            Quitar todos
          </Button>
          {acciones}
        </div>}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Gráficos generados */}
        <div className="space-y-4 min-w-0">
          <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Gráficos generados</h3>
          {disponibles.map((id) => {
            const incluida = seleccion.includes(id);
            return (
              <div
                key={id}
                className={`bg-white border rounded-lg shadow-sm p-5 transition-colors ${
                  incluida ? 'border-orange-300 ring-1 ring-orange-200' : 'border-zinc-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-zinc-900">{tituloDe(id)}</h4>
                    <div className="mt-1.5">
                      <Badge variant={incluida ? 'success' : 'info'}>{incluida ? 'En el informe' : 'Fuera del informe'}</Badge>
                    </div>
                  </div>
                  {!soloLectura && <Button
                    type="button"
                    variant={incluida ? 'outline' : 'accent'}
                    className="text-xs"
                    aria-pressed={incluida}
                    onClick={() => alternar(id)}
                  >
                    {incluida ? <X size={14} className="mr-1.5" aria-hidden /> : <Plus size={14} className="mr-1.5" aria-hidden />}
                    {incluida ? 'Quitar del informe' : 'Añadir al informe'}
                  </Button>}
                </div>
                {GRAFICAS_POR_SECCION[id] && (
                  <div className="mb-3 max-w-xs">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1" htmlFor={`grafica-${id}`}>Tipo de gráfica</label>
                    <select id={`grafica-${id}`} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm" value={graficasPorSeccion[id] ?? GRAFICA_PREDETERMINADA[id]} disabled={soloLectura} onChange={(e) => onGraficaPorSeccion(id, e.target.value as TipoGrafica)}>
                      {GRAFICAS_POR_SECCION[id]?.map((tipo) => <option key={tipo} value={tipo}>{tipo === 'DONA' ? 'Gráfica de dona' : tipo === 'CIRCULAR' ? 'Gráfica circular' : tipo === 'LINEAS' ? 'Gráfica de líneas' : tipo === 'BARRAS_APILADAS' ? 'Barras apiladas' : tipo === 'BARRAS_VERTICALES' ? 'Barras verticales' : 'Barras horizontales'}</option>)}
                    </select>
                  </div>
                )}
                <div className={incluida ? '' : 'opacity-60'}>
                  <CuerpoSeccion id={id} r={resultados} tipoGrafica={graficasPorSeccion[id] ?? GRAFICA_PREDETERMINADA[id]} />
                </div>
                <Interpretacion texto={analisis.secciones[id]} />
                {!soloLectura && (
                  <div className="mt-4">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1" htmlFor={`conclusion-${id}`}>Conclusión del sismólogo para este análisis</label>
                    <textarea
                      id={`conclusion-${id}`}
                      rows={3}
                      maxLength={5000}
                      value={conclusionesPorSeccion[id] ?? ''}
                      onChange={(e) => onConclusionesPorSeccion(id, e.target.value)}
                      placeholder="Redacte una conclusión específica para este análisis..."
                      className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Vista previa del documento */}
        <div className="space-y-4 min-w-0">
          <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Vista previa del informe</h3>
          <article className="bg-white border border-zinc-300 rounded-lg shadow-md overflow-hidden">
            <div className="h-2 bg-orange-500" />
            <div className="p-6 space-y-6">
              <header>
                <h2 className="text-xl font-bold text-zinc-900">{cabecera.titulo.trim() || 'Informe sin título'}</h2>
                <p className="text-xs text-zinc-500 mt-1">
                  SismoPaz · Informe {ETIQUETAS_TIPO_INFORME[cabecera.tipoInforme]} · {cabecera.periodo}
                  {cabecera.responsable ? ` · ${cabecera.responsable}` : ''}
                </p>
                {cabecera.filtros.length > 0 && (
                  <p className="text-xs text-zinc-500 mt-0.5">Filtros: {cabecera.filtros.join(' · ')}</p>
                )}
              </header>

              <section>
                <h4 className="text-sm font-bold text-zinc-900 border-l-4 border-orange-500 pl-2 mb-2">Resumen ejecutivo</h4>
                <p className="text-sm text-zinc-800 leading-relaxed">{resumenEjecutivo(analisis, incluidas)}</p>
              </section>

              {incluidas.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-8 text-center">
                  <p className="font-semibold text-zinc-700">El informe no tiene gráficos</p>
                  <p className="text-sm text-zinc-500 mt-1">
                    Use «Añadir al informe» en cualquiera de los gráficos generados para incluirlo aquí.
                  </p>
                </div>
              ) : (
                incluidas.map((id) => (
                  <section key={id} className="border-t border-zinc-200 pt-5">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h4 className="text-sm font-bold text-zinc-900 border-l-4 border-orange-500 pl-2">{tituloDe(id)}</h4>
                      {!soloLectura && (
                        <button
                          type="button"
                          onClick={() => alternar(id)}
                          aria-label={`Quitar «${tituloDe(id)}» del informe`}
                          className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-2.5 text-xs font-semibold text-zinc-600 border border-zinc-200 rounded-lg hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                        >
                          <X size={14} aria-hidden /> Quitar
                        </button>
                      )}
                    </div>
                    <CuerpoSeccion id={id} r={resultados} tipoGrafica={graficasPorSeccion[id] ?? GRAFICA_PREDETERMINADA[id]} />
                    <Interpretacion texto={analisis.secciones[id]} />
                    {conclusionesPorSeccion[id]?.trim() && (
                      <div className="mt-3 rounded-lg bg-orange-50 border border-orange-100 p-3">
                        <h5 className="text-xs font-bold text-orange-800 mb-1">Conclusión del sismólogo</h5>
                        <p className="text-sm text-zinc-800 whitespace-pre-wrap">{conclusionesPorSeccion[id]}</p>
                      </div>
                    )}
                  </section>
                ))
              )}

              {textosPresentes.map(([titulo, texto]) => (
                <section key={titulo} className="border-t border-zinc-200 pt-5">
                  <h4 className="text-sm font-bold text-zinc-900 border-l-4 border-orange-500 pl-2 mb-2">{titulo}</h4>
                  <p className="text-sm text-zinc-800 whitespace-pre-wrap leading-relaxed">{texto}</p>
                </section>
              ))}

              <p className="text-[11px] text-zinc-500 italic border-t border-zinc-200 pt-4">
                Análisis exclusivamente estadístico e histórico sobre eventos oficiales en estado “Publicado”. No constituye
                una predicción de futuros terremotos.
              </p>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
