'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { apiFetch } from '../../lib/api';

interface SismoResumenItem {
  id: number;
  occurredAt: string;
  magnitude: number;
  magnitudeType: string;
  depthKm: number;
  location: string;
  municipality: { id: number; name: string } | null;
  macroDistrict: { id: number; name: string } | null;
}

interface ReporteGraveItem {
  idReporte: number;
  macrodistrito: string;
  grado: number;
  numeroRomano: string;
  intensidadNombre: string;
  danos: string[];
  comentario: string | null;
  estado: string;
  fechaReporte: string;
}

interface ResumenDashboardResponse {
  ultimoSismo: SismoResumenItem | null;
  reportesMasGravesUltimoSismo: ReporteGraveItem[];
  sismoMasGrave: SismoResumenItem | null;
  estadisticasMes: {
    totalEventos: number;
    magnitudPromedio: number | null;
    magnitudMaxima: number | null;
    magnitudMinima: number | null;
    totalPublicados: number;
  };
}

function formatZona(sismo: SismoResumenItem): string {
  const partes: string[] = [];
  if (sismo.macroDistrict?.name) partes.push(sismo.macroDistrict.name);
  if (sismo.municipality?.name) partes.push(sismo.municipality.name);
  if (partes.length > 0) return partes.join(', ');
  return sismo.location || 'Zona no especificada';
}

function formatFechaBot(iso: string): string {
  return new Date(iso).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' BOT';
}

function formatHaceCuanto(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (diffMs < 0) return 'Reciente';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `Hace ${Math.max(1, mins)} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  const dias = Math.floor(hrs / 24);
  return `Hace ${dias} d`;
}

export function ResumenSismico() {
  const [data, setData] = useState<ResumenDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<ResumenDashboardResponse>('/public/sismos/resumen')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err: any) => {
        if (active) setError(err.message || 'No se pudo cargar el resumen sísmico');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="animate-pulse">
            <div className="h-3 w-28 bg-zinc-200 rounded mb-3" />
            <div className="h-8 w-24 bg-zinc-200 rounded mb-2" />
            <div className="h-3 w-40 bg-zinc-100 rounded" />
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <p className="text-sm text-zinc-500">
          Resumen sísmico temporalmente no disponible ({error}).
        </p>
      </Card>
    );
  }

  const ultimo = data?.ultimoSismo ?? null;
  const reportesGraves = data?.reportesMasGravesUltimoSismo ?? [];
  const grave = data?.sismoMasGrave ?? null;
  const stats = data?.estadisticasMes;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Situación Sísmica (Eventos Publicados)
        </p>
        <Link href="/mapa" className="text-xs font-semibold text-orange-600 hover:underline">
          Ver visor cartográfico →
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Último sismo */}
        <Card>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Último Sismo Registrado
            </span>
            {ultimo && (
              <Badge variant="info">{formatHaceCuanto(ultimo.occurredAt)}</Badge>
            )}
          </div>
          {ultimo ? (
            <div className="space-y-1">
              <div className="text-2xl font-extrabold text-zinc-900">
                {ultimo.magnitude.toFixed(1)} {ultimo.magnitudeType}
              </div>
              <p className="text-sm font-medium text-zinc-800 truncate" title={formatZona(ultimo)}>
                📍 {formatZona(ultimo)}
              </p>
              <p className="text-xs text-zinc-500">
                Profundidad: {ultimo.depthKm} km · {formatFechaBot(ultimo.occurredAt)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-zinc-500 py-2">
              Sin eventos sísmicos publicados aún.
            </p>
          )}
        </Card>

        {/* Sismo más grave */}
        <Card>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Sismo Más Grave
            </span>
            {grave && (
              <Badge variant={grave.magnitude >= 4.5 ? 'severe' : 'warning'}>
                Máxima Magnitud
              </Badge>
            )}
          </div>
          {grave ? (
            <div className="space-y-1">
              <div className="text-2xl font-extrabold text-zinc-900">
                {grave.magnitude.toFixed(1)} {grave.magnitudeType}
              </div>
              <p className="text-sm font-medium text-zinc-800 truncate" title={formatZona(grave)}>
                📍 {formatZona(grave)}
              </p>
              <p className="text-xs text-zinc-500">
                Profundidad: {grave.depthKm} km · {formatFechaBot(grave.occurredAt)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-zinc-500 py-2">
              Sin eventos sísmicos publicados aún.
            </p>
          )}
        </Card>

        {/* Resumen últimos 30 días */}
        <Card>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Actividad (Últimos 30 Días)
            </span>
            <Badge variant="info">
              {stats?.totalPublicados ?? 0} históricos
            </Badge>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-extrabold text-orange-600">
              {stats?.totalEventos ?? 0} eventos
            </div>
            <p className="text-sm font-medium text-zinc-800">
              {stats?.magnitudPromedio !== null && stats?.magnitudPromedio !== undefined
                ? `Magnitud promedio: ${stats.magnitudPromedio.toFixed(2)}`
                : 'Sin actividad en los últimos 30 días'}
            </p>
            <p className="text-xs text-zinc-500">
              {stats?.magnitudMinima !== null && stats?.magnitudMaxima !== null
                ? `Rango: ${stats?.magnitudMinima.toFixed(1)} – ${stats?.magnitudMaxima.toFixed(1)}`
                : 'Catálogo oficial verificado (WGS 84)'}
            </p>
          </div>
        </Card>
      </div>

      {/* Reportes más graves del último sismo */}
      {ultimo && (
        <div className="mt-4">
          <Card
            title="Reportes ciudadanos más graves del último sismo"
            subtitle={`${ultimo.magnitude.toFixed(1)} ${ultimo.magnitudeType} · ${formatZona(ultimo)} · ${formatFechaBot(ultimo.occurredAt)}`}
          >
            {reportesGraves.length === 0 ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-zinc-500">
                <span>Aún no se registraron reportes ciudadanos asociados a este último sismo.</span>
                <Link
                  href="/reportar"
                  className="text-xs font-semibold text-orange-600 hover:underline whitespace-nowrap"
                >
                  Reportar percepción →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {reportesGraves.map((rep) => (
                  <div
                    key={rep.idReporte}
                    className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900">
                        📍 {rep.macrodistrito}
                      </span>
                      <Badge variant={rep.grado >= 6 ? 'severe' : 'warning'}>
                        MMI {rep.numeroRomano} · {rep.intensidadNombre}
                      </Badge>
                    </div>

                    {rep.danos.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {rep.danos.map((d) => (
                          <span
                            key={d}
                            className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    )}

                    {rep.comentario && (
                      <p className="text-xs text-zinc-700 line-clamp-2">
                        “{rep.comentario}”
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 border-t border-zinc-200">
                      <span>{rep.estado}</span>
                      <span>{formatFechaBot(rep.fechaReporte)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
