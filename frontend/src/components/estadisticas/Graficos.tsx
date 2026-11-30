'use client';

import React from 'react';
import { Card } from '../ui/Card';

/** Tarjeta de indicador (mismo estilo que el resto del sistema). */
export function Kpi({
  etiqueta,
  valor,
  nota,
  acento = false,
}: {
  etiqueta: string;
  valor: string;
  nota?: string;
  acento?: boolean;
}) {
  return (
    <Card>
      <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider block mb-1">{etiqueta}</span>
      <div className={`text-3xl font-extrabold ${acento ? 'text-orange-600' : 'text-zinc-900'}`}>{valor}</div>
      {nota && <span className="text-xs text-zinc-500 font-medium">{nota}</span>}
    </Card>
  );
}

export function SinDatos({ texto = 'No hay datos para los filtros seleccionados.' }: { texto?: string }) {
  return <div className="py-10 text-center text-sm text-zinc-500">{texto}</div>;
}

/** Barras horizontales: ranking por macrodistrito, reportes por estado, etc. */
export function BarrasHorizontales({
  datos,
}: {
  datos: Array<{ etiqueta: string; valor: number; extra?: string; tenue?: boolean }>;
}) {
  const max = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <ul className="space-y-2">
      {datos.map((d) => (
        <li key={d.etiqueta} className="flex items-center gap-3 text-sm">
          <span className="w-36 shrink-0 truncate text-zinc-700" title={d.etiqueta}>
            {d.etiqueta}
          </span>
          <div className="flex-1 h-5 bg-zinc-100 rounded overflow-hidden">
            <div
              className={`h-full rounded ${d.tenue ? 'bg-zinc-400' : 'bg-orange-500'}`}
              style={{ width: `${(d.valor / max) * 100}%` }}
            />
          </div>
          <span className="w-24 shrink-0 text-right font-semibold text-zinc-900">
            {d.valor}
            {d.extra ? <span className="text-xs font-normal text-zinc-500"> {d.extra}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Columnas verticales: serie temporal y reportes por grado MMI. */
export function Columnas({
  datos,
  alto = 190,
}: {
  datos: Array<{ etiqueta: string; valor: number; titulo?: string }>;
  alto?: number;
}) {
  const max = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-full w-max">
        <div className="flex items-end gap-1.5" style={{ height: alto }}>
          {datos.map((d) => (
            <div
              key={d.etiqueta}
              className="flex flex-col items-center justify-end h-full flex-1 min-w-[40px]"
              title={d.titulo ?? `${d.etiqueta}: ${d.valor}`}
            >
              <span className="text-[10px] font-semibold text-zinc-600 mb-0.5">{d.valor}</span>
              <div
                className="w-full max-w-[40px] bg-orange-500 hover:bg-orange-600 transition-colors rounded-t"
                style={{ height: `${(d.valor / max) * 78}%`, minHeight: d.valor > 0 ? 3 : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 mt-1 border-t border-zinc-200 pt-1">
          {datos.map((d) => (
            <div key={d.etiqueta} className="flex-1 min-w-[40px] text-center text-[10px] text-zinc-500 truncate" title={d.etiqueta}>
              {d.etiqueta}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Dona SVG (distribucion por profundidad focal). */
export function Dona({
  datos,
  etiquetaCentro = 'eventos',
}: {
  datos: Array<{ etiqueta: string; valor: number; color: string }>;
  etiquetaCentro?: string;
}) {
  const total = datos.reduce((s, d) => s + d.valor, 0);
  const r = 42;
  const circunferencia = 2 * Math.PI * r;
  let acumulado = 0;

  return (
    <svg viewBox="0 0 120 120" className="w-40 h-40 shrink-0" role="img" aria-label="Gráfico de dona">
      <circle cx="60" cy="60" r={r} fill="none" stroke="#f4f4f5" strokeWidth="16" />
      {total > 0 &&
        datos.map((d) => {
          const largo = (d.valor / total) * circunferencia;
          const arco = (
            <circle
              key={d.etiqueta}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth="16"
              strokeDasharray={`${largo} ${circunferencia - largo}`}
              strokeDashoffset={-acumulado}
              transform="rotate(-90 60 60)"
            />
          );
          acumulado += largo;
          return arco;
        })}
      <text x="60" y="60" textAnchor="middle" fontSize="20" fontWeight="800" fill="#18181b">
        {total}
      </text>
      <text x="60" y="74" textAnchor="middle" fontSize="8" fill="#71717a">
        {etiquetaCentro}
      </text>
    </svg>
  );
}

/** Barras apiladas comparables entre filas (profundidad por macrodistrito). */
export function BarraApilada({
  filas,
  claves,
  colores,
}: {
  filas: Array<{ etiqueta: string; valores: Record<string, number> }>;
  claves: readonly string[];
  colores: Record<string, string>;
}) {
  const totales = filas.map((f) => claves.reduce((s, c) => s + (f.valores[c] ?? 0), 0));
  const max = Math.max(...totales, 1);

  return (
    <ul className="space-y-2">
      {filas.map((f, i) => (
        <li key={f.etiqueta} className="flex items-center gap-3 text-sm">
          <span className="w-36 shrink-0 truncate text-zinc-700" title={f.etiqueta}>
            {f.etiqueta}
          </span>
          <div className="flex-1 h-5 bg-zinc-100 rounded overflow-hidden">
            <div className="flex h-full" style={{ width: `${(totales[i] / max) * 100}%` }}>
              {claves.map((c) => (
                <div
                  key={c}
                  title={`${c}: ${f.valores[c] ?? 0}`}
                  style={{ flexGrow: f.valores[c] ?? 0, backgroundColor: colores[c] }}
                />
              ))}
            </div>
          </div>
          <span className="w-10 shrink-0 text-right font-semibold text-zinc-900">{totales[i]}</span>
        </li>
      ))}
    </ul>
  );
}
