'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { apiFetch } from '../../../lib/api';
import type { PublicSismo } from '../../../components/mapa/SeismicMap';

const ContextualMap = dynamic(
  () => import('../../../components/mapa/ContextualMap'),
  {
    ssr: false,
    loading: () => (
      <div className="h-[460px] animate-pulse bg-zinc-100 rounded-lg border border-zinc-200 flex items-center justify-center text-zinc-400 text-sm">
        Cargando mapa contextual del hipocentro...
      </div>
    ),
  },
);

const fechaBot = (f: string) =>
  new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'full',
    timeStyle: 'medium',
    timeZone: 'America/La_Paz',
  }).format(new Date(f));

const fechaUtc = (f: string) =>
  new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'full',
    timeStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(f));

const badgeProfundidad = (z: number) => {
  if (z <= 30) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
        Superficial ({z.toFixed(1)} km)
      </span>
    );
  }
  if (z <= 70) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-orange-100 text-orange-800">
        Intermedia ({z.toFixed(1)} km)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-100 text-rose-800">
      Profunda ({z.toFixed(1)} km)
    </span>
  );
};

export default function FichaSismoPage() {
  const { sismoId } = useParams();
  const id = Number(sismoId);
  const [evento, setEvento] = useState<PublicSismo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setCargando(true);
    apiFetch<PublicSismo>(`/public/sismos/${id}`)
      .then(setEvento)
      .catch((e) => setError(e instanceof Error ? e.message : 'Evento no encontrado'))
      .finally(() => setCargando(false));
  }, [id]);

  if (cargando) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center gap-3 bg-zinc-50 rounded-xl border border-zinc-200">
        <span className="w-8 h-8 rounded-full border-4 border-orange-500 border-t-transparent animate-spin" />
        <p className="text-zinc-600 text-sm font-semibold">Cargando ficha técnica oficial del sismo...</p>
      </div>
    );
  }

  if (error || !evento) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center gap-4 p-6 rounded-xl bg-rose-50 border border-rose-200 text-center max-w-xl mx-auto my-8">
        <span className="text-3xl">⚠️</span>
        <div>
          <h2 className="text-lg font-bold text-rose-900">Evento no disponible</h2>
          <p className="text-sm text-rose-700 mt-1">{error || 'El sismo solicitado no existe o no se encuentra publicado.'}</p>
        </div>
        <Link
          href="/mapa"
          className="min-h-[44px] px-5 py-2.5 bg-zinc-900 text-white font-semibold rounded-lg hover:bg-zinc-800 transition-colors text-sm"
        >
          ← Volver al mapa general
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* NAVEGACIÓN Y ENCABEZADO */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <Link
            href="/mapa"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-orange-600 mb-2 transition-colors"
          >
            ← Volver al catálogo y visor cartográfico
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
              Ficha Técnica del Sismo #{evento.id}
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
              Oficial Publicado
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Parámetros geodésicos bajo WGS 84 (<code className="font-mono text-xs">EPSG:4326</code>) · Fuente registrada: {evento.source}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/mapa"
            className="min-h-[44px] px-4 py-2 border border-zinc-300 text-zinc-800 font-semibold text-xs rounded-lg hover:bg-zinc-50 transition-colors flex items-center justify-center shadow-sm"
          >
            ← Volver al Mapa General
          </Link>
        </div>
      </div>

      {/* TARJETA DESTACADA DEL EVENTO */}
      <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Epicentro Georreferenciado
          </span>
          <h2 className="text-2xl font-black text-zinc-900 mt-0.5">
            {evento.location}
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            {evento.municipality ? `Municipio: ${evento.municipality.name}` : 'Municipio no especificado'}
            {evento.macroDistrict ? ` · Macrodistrito: ${evento.macroDistrict.name}` : ''}
            {!evento.municipality && evento.province ? ` · Provincia: ${evento.province}` : ''}
            {evento.department ? ` · Departamento: ${evento.department}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-center px-5 py-3 bg-orange-50 border border-orange-200 rounded-xl">
            <div className="text-xs font-bold uppercase tracking-wider text-orange-700">Magnitud</div>
            <div className="text-3xl font-black text-orange-600 mt-0.5">
              {evento.magnitude.toFixed(1)} <span className="text-lg font-bold">{evento.magnitudeType}</span>
            </div>
          </div>

          <div className="text-center px-5 py-3 bg-zinc-50 border border-zinc-200 rounded-xl">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Profundidad</div>
            <div className="text-3xl font-black text-zinc-800 mt-0.5">
              {evento.depthKm.toFixed(1)} <span className="text-base font-semibold text-zinc-500">km</span>
            </div>
          </div>
        </div>
      </div>

      {/* DETALLES TÉCNICOS + MAPA CONTEXTUAL */}
      <div className="grid gap-6 lg:grid-cols-[1fr_480px]">
        {/* PARÁMETROS GEODÉSICOS Y TEMPORALES (RF3.03) */}
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm space-y-6">
          <h3 className="font-bold text-zinc-900 text-lg border-b border-zinc-100 pb-3">
            Especificaciones Técnicas del Hipocentro
          </h3>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-3 bg-zinc-50 rounded-lg">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1">
                Clasificación Focal
              </dt>
              <dd>{badgeProfundidad(evento.depthKm)}</dd>
            </div>

            <div className="p-3 bg-zinc-50 rounded-lg">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1">
                Fuente Sismológica
              </dt>
              <dd className="font-bold text-zinc-900">
                {evento.source}
                {evento.externalId && (
                  <span className="block text-xs font-mono font-normal text-zinc-500 mt-0.5">
                    ID: {evento.externalId}
                  </span>
                )}
              </dd>
            </div>

            <div className="col-span-1 sm:col-span-2 p-3 bg-zinc-50 rounded-lg space-y-1">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Hora Local Bolivia (BOT, UTC−4)
              </dt>
              <dd className="text-base font-bold text-zinc-900">
                {fechaBot(evento.occurredAt)}
              </dd>
            </div>

            <div className="col-span-1 sm:col-span-2 p-3 bg-zinc-50 rounded-lg space-y-1">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Tiempo Universal Coordinado (UTC)
              </dt>
              <dd className="text-sm font-medium text-zinc-700">
                {fechaUtc(evento.occurredAt)}
              </dd>
            </div>

            <div className="col-span-1 sm:col-span-2 p-3 bg-zinc-50 rounded-lg space-y-1">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Coordenadas Geodésicas Decimales (WGS 84)
              </dt>
              <dd className="font-mono text-sm font-bold text-zinc-900">
                Latitud: {evento.latitude.toFixed(6)}° · Longitud: {evento.longitude.toFixed(6)}°
              </dd>
              <dd className="text-[11px] text-zinc-500">
                Válidas bajo estándar geodésico RNF06 en el hemisferio sur / occidental.
              </dd>
            </div>

            <div className="p-3 bg-zinc-50 rounded-lg">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-0.5">
                Distancia a Plaza Murillo
              </dt>
              <dd className="text-lg font-bold text-zinc-900">
                {evento.epicentralDistanceKm} <span className="text-xs font-normal text-zinc-500">km</span>
              </dd>
            </div>

            <div className="p-3 bg-zinc-50 rounded-lg">
              <dt className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-0.5">
                Distancia al Radio Urbano
              </dt>
              <dd className="text-lg font-bold text-zinc-900">
                {evento.urbanAreaDistanceKm === null ? (
                  <span className="text-xs text-zinc-500">No computada</span>
                ) : (
                  <>
                    {evento.urbanAreaDistanceKm} <span className="text-xs font-normal text-zinc-500">km</span>
                  </>
                )}
              </dd>
            </div>
          </dl>

          <div className="p-4 rounded-lg bg-orange-50/70 border border-orange-200 text-xs text-orange-950 space-y-1 leading-relaxed">
            <strong>Nota técnica:</strong> Este evento figura en el catálogo publicado. Las distancias y el círculo del mapa son referencias cartográficas académicas calculadas con coordenadas WGS 84; no representan una predicción ni un radio oficial de daños.
          </div>
        </div>

        {/* MAPA CONTEXTUAL CENTRADO (RF3.03) */}
        <div>
          <ContextualMap
            latitud={evento.latitude}
            longitud={evento.longitude}
            location={evento.location}
            magnitude={evento.magnitude}
            magnitudeType={evento.magnitudeType}
            depthKm={evento.depthKm}
          />
        </div>
      </div>
    </div>
  );
}
