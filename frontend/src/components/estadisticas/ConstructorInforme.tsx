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
  tipoInforme:
    | 'ACTIVIDAD'
    | 'GEOGRAFICO'
    | 'PROFUNDIDAD'
    | 'CIUDADANOS'
    | 'COMPARATIVO'
    | 'INTEGRAL';
  periodo: string;
  responsable?: string;
  filtros: string[];
}

export interface TextosInforme {
  observaciones?: string | null;
  conclusionesTecnicas?: string | null;
  recomendaciones?: string | null;
}

interface Props {
  resultados: Resultados;
  analisis: Analisis;
  /** Secciones (gráficos) incluidas en el informe. */
  seleccion: SeccionId[];
  onSeleccion: (seleccion: SeccionId[]) => void;
  cabecera: CabeceraInforme;
  textos: TextosInforme;
  /** Botones adicionales en la barra superior (p. ej. "Guardar informe"). */
  acciones?: React.ReactNode;
  soloLectura?: boolean;
}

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

function CuerpoSeccion({ id, r }: { id: SeccionId; r: Resultados }) {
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
      return (
        <Columnas
          datos={f.map((x) => ({
            etiqueta: x.periodo,
            valor: x.totalEventos,
            titulo: `${x.periodo}: ${x.totalEventos} eventos · magnitud prom. ${fmt(x.magnitudPromedio)} · máx. ${fmt(x.magnitudMaxima)}`,
          }))}
        />
      );
    }

    case 'profundidad': {
      const p = r.profundidad ?? [];
      const total = p.reduce((s, x) => s + x.totalEventos, 0);
      if (total === 0) return <SinDatos />;
      return (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <Dona
            datos={p.map((x) => ({
              etiqueta: x.clasificacion,
              valor: x.totalEventos,
              color: COLORES_PROFUNDIDAD[x.clasificacion] ?? '#a1a1aa',
            }))}
          />
          <ul className="flex-1 w-full space-y-2 text-sm">
            {p.map((x) => (
              <li key={x.clasificacion} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-zinc-700">
                  <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: COLORES_PROFUNDIDAD[x.clasificacion] }} />
                  {x.clasificacion} <span className="text-xs text-zinc-400">({x.rango})</span>
                </span>
                <span className="font-semibold text-zinc-900">
                  {x.totalEventos}{' '}
                  <span className="text-xs font-normal text-zinc-500">({fmt((x.totalEventos * 100) / total, 1)}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    case 'macro_ranking': {
      const m = r.macrodistritos;
      if (!m || !m.ranking.some((x) => x.totalEventos > 0)) return <SinDatos />;
      return (
        <>
          <BarrasHorizontales
            datos={m.ranking.map((x) => ({
              etiqueta: x.ranking ? `${x.ranking}. ${x.macrodistrito}` : x.macrodistrito,
              valor: x.totalEventos,
              tenue: x.idMacrodistrito === null,
            }))}
          />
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
            <BarrasHorizontales
              datos={p.porEstado.map((e) => ({ etiqueta: e.estado, valor: e.totalReportes, extra: `${fmt(e.porcentaje, 1)}%` }))}
            />
          )}
        </div>
      );
    }

    case 'part_macro': {
      const p = r.participacion;
      if (!p || p.totalReportes === 0 || p.porMacrodistrito.length === 0) {
        return <SinDatos texto="Aún no hay reportes ciudadanos en el período seleccionado." />;
      }
      return (
        <BarrasHorizontales datos={p.porMacrodistrito.map((m) => ({ etiqueta: m.macrodistrito, valor: m.totalReportes }))} />
      );
    }

    case 'part_mmi': {
      const p = r.participacion;
      if (!p || p.totalReportes === 0 || p.porIntensidad.length === 0) {
        return <SinDatos texto="Aún no hay reportes ciudadanos en el período seleccionado." />;
      }
      return (
        <Columnas
          alto={150}
          datos={p.porIntensidad.map((i) => ({
            etiqueta: i.numeroRomano,
            valor: i.totalReportes,
            titulo: `Grado ${i.grado} (${i.numeroRomano})${i.nombre ? ` · ${i.nombre}` : ''}: ${i.totalReportes} reportes`,
          }))}
        />
      );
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

export function ConstructorInforme({ resultados, analisis, seleccion, onSeleccion, cabecera, textos, acciones, soloLectura = false }: Props) {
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
                <div className={incluida ? '' : 'opacity-60'}>
                  <CuerpoSeccion id={id} r={resultados} />
                </div>
                <Interpretacion texto={analisis.secciones[id]} />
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
                  SismoPaz · Informe {cabecera.tipoInforme === 'TECNICO' ? 'técnico' : 'administrativo'} · {cabecera.periodo}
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
                      <button
                        type="button"
                        onClick={() => alternar(id)}
                        aria-label={`Quitar «${tituloDe(id)}» del informe`}
                        className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-2.5 text-xs font-semibold text-zinc-600 border border-zinc-200 rounded-lg hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                      >
                        <X size={14} aria-hidden /> Quitar
                      </button>
                    </div>
                    <CuerpoSeccion id={id} r={resultados} />
                    <Interpretacion texto={analisis.secciones[id]} />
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
