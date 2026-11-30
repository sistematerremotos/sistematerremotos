'use client';

import React from 'react';
import { Card } from '../ui/Card';
import { BarraApilada, BarrasHorizontales, Columnas, Dona, Kpi, SinDatos } from './Graficos';
import {
  CLASIFICACIONES,
  COLORES_PROFUNDIDAD,
  Frecuencia,
  Macrodistritos,
  Participacion,
  Profundidad,
  Resultados,
  Resumen,
  fmt,
} from '../../lib/estadisticas';

export function SeccionResumen({ resumen }: { resumen: Resumen }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <Kpi etiqueta="Eventos publicados" valor={fmt(resumen.totalEventos, 0)} nota="Catálogo oficial verificado" acento />
      <Kpi etiqueta="Magnitud máxima" valor={fmt(resumen.magnitudMaxima)} />
      <Kpi etiqueta="Magnitud mínima" valor={fmt(resumen.magnitudMinima)} />
      <Kpi etiqueta="Magnitud promedio" valor={fmt(resumen.magnitudPromedio)} />
      <Kpi
        etiqueta="Intervalo promedio"
        valor={resumen.intervaloPromedioDias === null ? '—' : `${fmt(resumen.intervaloPromedioDias, 1)} d`}
        nota="Entre eventos consecutivos"
      />
    </div>
  );
}

export function SeccionProfundidad({ profundidad }: { profundidad: Profundidad[] }) {
  const total = profundidad.reduce((s, p) => s + p.totalEventos, 0);
  return (
    <Card title="Distribución por profundidad focal">
      {total === 0 ? (
        <SinDatos />
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <Dona
            datos={profundidad.map((p) => ({
              etiqueta: p.clasificacion,
              valor: p.totalEventos,
              color: COLORES_PROFUNDIDAD[p.clasificacion] ?? '#a1a1aa',
            }))}
          />
          <ul className="flex-1 w-full space-y-2 text-sm">
            {profundidad.map((p) => (
              <li key={p.clasificacion} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-zinc-700">
                  <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: COLORES_PROFUNDIDAD[p.clasificacion] }} />
                  {p.clasificacion} <span className="text-xs text-zinc-400">({p.rango})</span>
                </span>
                <span className="font-semibold text-zinc-900">
                  {p.totalEventos}{' '}
                  <span className="text-xs font-normal text-zinc-500">({fmt((p.totalEventos * 100) / total, 1)}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export function SeccionFrecuencia({ frecuencia }: { frecuencia: Frecuencia[] }) {
  return (
    <Card title="Frecuencia de eventos por período">
      {frecuencia.length === 0 ? (
        <SinDatos />
      ) : (
        <Columnas
          datos={frecuencia.map((f) => ({
            etiqueta: f.periodo,
            valor: f.totalEventos,
            titulo: `${f.periodo}: ${f.totalEventos} eventos · magnitud prom. ${fmt(f.magnitudPromedio)} · máx. ${fmt(f.magnitudMaxima)}`,
          }))}
        />
      )}
    </Card>
  );
}

export function SeccionMacrodistritos({ data }: { data: Macrodistritos }) {
  const hayDatos = data.ranking.some((r) => r.totalEventos > 0);
  const haySinAsignar = data.ranking.some((r) => r.idMacrodistrito === null);

  return (
    <div className="space-y-6">
      <Card title="Eventos por macrodistrito (ranking)">
        {!hayDatos ? (
          <SinDatos />
        ) : (
          <>
            <BarrasHorizontales
              datos={data.ranking.map((r) => ({
                etiqueta: r.ranking ? `${r.ranking}. ${r.macrodistrito}` : r.macrodistrito,
                valor: r.totalEventos,
                tenue: r.idMacrodistrito === null,
              }))}
            />
            <div className="overflow-x-auto mt-5">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    <th className="p-3">#</th>
                    <th className="p-3">Macrodistrito</th>
                    <th className="p-3 text-right">Eventos</th>
                    <th className="p-3 text-right">Magnitud prom.</th>
                    <th className="p-3 text-right">Magnitud máx.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {data.ranking.map((r) => (
                    <tr key={r.macrodistrito} className="hover:bg-zinc-50">
                      <td className="p-3 text-zinc-500">{r.ranking ?? '—'}</td>
                      <td className="p-3 font-medium text-zinc-900">{r.macrodistrito}</td>
                      <td className="p-3 text-right">{r.totalEventos}</td>
                      <td className="p-3 text-right text-zinc-600">{fmt(r.magnitudPromedio)}</td>
                      <td className="p-3 text-right text-zinc-600">{fmt(r.magnitudMaxima)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {haySinAsignar && (
              <p className="text-xs text-zinc-500 mt-3">
                “Sin asignar” agrupa los eventos publicados que no tienen macrodistrito (por ejemplo, los ubicados fuera del
                radio urbano). No participa en el ranking.
              </p>
            )}
          </>
        )}
      </Card>

      <Card title="Profundidad focal por macrodistrito">
        {!hayDatos ? (
          <SinDatos />
        ) : (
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
              filas={data.profundidadPorMacrodistrito.map((f) => ({
                etiqueta: f.macrodistrito,
                valores: { Superficial: f.Superficial, Intermedia: f.Intermedia, Profunda: f.Profunda },
              }))}
              claves={CLASIFICACIONES}
              colores={COLORES_PROFUNDIDAD}
            />
          </>
        )}
      </Card>
    </div>
  );
}

export function SeccionParticipacion({ participacion }: { participacion: Participacion }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Kpi etiqueta="Reportes ciudadanos" valor={fmt(participacion.totalReportes, 0)} nota="Percepción MMI recibida" acento />
        <Kpi
          etiqueta="Eventos oficiales asociados"
          valor={fmt(participacion.eventosOficialesAsociados, 0)}
          nota="Con al menos un reporte ciudadano"
        />
      </div>

      {participacion.totalReportes === 0 ? (
        <Card title="Participación ciudadana">
          <SinDatos texto="Aún no hay reportes ciudadanos en el período seleccionado." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Reportes por estado">
            <BarrasHorizontales
              datos={participacion.porEstado.map((e) => ({
                etiqueta: e.estado,
                valor: e.totalReportes,
                extra: `${fmt(e.porcentaje, 1)}%`,
              }))}
            />
          </Card>
          <Card title="Reportes por macrodistrito">
            <BarrasHorizontales
              datos={participacion.porMacrodistrito.map((m) => ({ etiqueta: m.macrodistrito, valor: m.totalReportes }))}
            />
          </Card>
          <div className="lg:col-span-2">
            <Card title="Reportes por intensidad percibida (MMI)">
              <Columnas
                alto={150}
                datos={participacion.porIntensidad.map((i) => ({
                  etiqueta: i.numeroRomano,
                  valor: i.totalReportes,
                  titulo: `Grado ${i.grado} (${i.numeroRomano})${i.nombre ? ` · ${i.nombre}` : ''}: ${i.totalReportes} reportes`,
                }))}
              />
            </Card>
          </div>
        </div>
      )}
      <p className="text-xs text-zinc-500">
        Solo se muestran datos agregados. No se publican datos personales de los ciudadanos.
      </p>
    </div>
  );
}

/** Muestra las secciones presentes en un informe (previsualizacion y detalle). */
export function VistaResultados({ resultados }: { resultados: Resultados }) {
  return (
    <div className="space-y-6">
      {resultados.resumen && <SeccionResumen resumen={resultados.resumen} />}
      {resultados.frecuencia && <SeccionFrecuencia frecuencia={resultados.frecuencia} />}
      {resultados.profundidad && <SeccionProfundidad profundidad={resultados.profundidad} />}
      {resultados.macrodistritos && <SeccionMacrodistritos data={resultados.macrodistritos} />}
      {resultados.participacion && <SeccionParticipacion participacion={resultados.participacion} />}
    </div>
  );
}
