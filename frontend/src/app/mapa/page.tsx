'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { apiFetch } from '../../lib/api';
import type { PublicSismo } from '../../components/mapa/SeismicMap';

const SeismicMap = dynamic(() => import('../../components/mapa/SeismicMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[520px] w-full animate-pulse bg-zinc-100 rounded-lg flex items-center justify-center text-zinc-400 text-sm">
      Cargando visor cartográfico WGS 84...
    </div>
  ),
});

type Catalogo = {
  eventos: PublicSismo[];
  mapaEventos: PublicSismo[];
  paginacion: { pagina: number; limite: number; total: number; totalPaginas: number };
  mapaTruncado: boolean;
};

type Territorios = {
  municipios: Array<{ idMunicipio: number; nombre: string }>;
  macrodistritos: Array<{ idMacrodistrito: number; idMunicipio: number; nombre: string }>;
};

const vacio: Catalogo = {
  eventos: [],
  mapaEventos: [],
  paginacion: { pagina: 1, limite: 10, total: 0, totalPaginas: 1 },
  mapaTruncado: false,
};

const fechaBot = (f: string) =>
  new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/La_Paz',
  }).format(new Date(f));

const fechaUtc = (f: string) =>
  new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(f));

const haceHoras = (f: string, h: number) => Date.now() - new Date(f).getTime() <= h * 3600 * 1000;

const badgeProfundidad = (z: number) => {
  if (z <= 30) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
        Superficial ({z.toFixed(0)} km)
      </span>
    );
  }
  if (z <= 70) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-orange-100 text-orange-800">
        Intermedia ({z.toFixed(0)} km)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800">
      Profunda ({z.toFixed(0)} km)
    </span>
  );
};

export default function MapaPage() {
  const [catalogo, setCatalogo] = useState<Catalogo>(vacio);
  const [territorios, setTerritorios] = useState<Territorios>({ municipios: [], macrodistritos: [] });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filtros, setFiltros] = useState({
    ubicacion: '',
    idMunicipio: '',
    idMacrodistrito: '',
    fechaDesde: '',
    fechaHasta: '',
    magnitudMin: '',
    magnitudMax: '',
  });
  const [eventoActivo, setEventoActivo] = useState<PublicSismo | null>(null);
  const [emergencia, setEmergencia] = useState(false);

  const cargar = useCallback(
    (pagina = 1, limpiar = false) => {
      setCargando(true);
      setError('');
      const valores = limpiar
        ? { ubicacion: '', idMunicipio: '', idMacrodistrito: '', fechaDesde: '', fechaHasta: '', magnitudMin: '', magnitudMax: '' }
        : filtros;
      if (limpiar) setFiltros(valores);

      const params = new URLSearchParams({ pagina: String(pagina), limite: '10' });
      Object.entries(valores).forEach(([k, v]) => v && params.set(k, v));

      apiFetch<Catalogo>(`/public/sismos?${params}`)
        .then(setCatalogo)
        .catch((e) => setError(e instanceof Error ? e.message : 'Error cargando catálogo'))
        .finally(() => setCargando(false));
    },
    [filtros],
  );

  useEffect(() => {
    cargar();
    apiFetch<Territorios>('/public/sismos/territorios')
      .then(setTerritorios)
      .catch(() => setTerritorios({ municipios: [], macrodistritos: [] }));
  }, [cargar]);

  // Polling automático en tiempo real para detección de sismos activos (RF3.02)
  useEffect(() => {
    const consultarActivo = async () => {
      try {
        const act = await apiFetch<PublicSismo | null>('/public/sismos/activo');
        if (act && (!eventoActivo || act.id !== eventoActivo.id)) {
          setEventoActivo(act);
          setEmergencia(true);
        }
      } catch {
        /* Silencio en polling de red */
      }
    };
    const t = setInterval(consultarActivo, 10000);
    return () => clearInterval(t);
  }, [eventoActivo?.id]);

  const toggleSimuladorEmergencia = () => {
    if (!emergencia) {
      // Disparar modo emergencia con el sismo más reciente disponible
      const sismoDemo = catalogo.eventos[0] || catalogo.mapaEventos[0];
      if (sismoDemo) {
        setEventoActivo(sismoDemo);
        setEmergencia(true);
      }
    } else {
      setEmergencia(false);
    }
  };

  const tieneFiltros = Object.values(filtros).some(Boolean);
  const eventosUltimas48h = catalogo.mapaEventos.filter((e) => haceHoras(e.occurredAt, 48));
  const vacioInformativo = !tieneFiltros && eventosUltimas48h.length === 0;

  const campo = (k: string, v: string) => setFiltros((prev) => ({ ...prev, [k]: v }));
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    cargar(1);
  };

  const macrodistritosFiltrados = territorios.macrodistritos.filter(
    (x) => !filtros.idMunicipio || String(x.idMunicipio) === filtros.idMunicipio,
  );

  return (
    <div className="space-y-6">
      {/* CABECERA PRINCIPAL */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-200 text-zinc-800 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Acceso Público Libre · Sin Autenticación (RF3.01)
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
            Mapeo de Sismos y Riesgo Geográfico
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Catálogo oficial verificado del Municipio de La Paz · Datum WGS 84 (<code className="font-mono text-xs">EPSG:4326</code>) · Horarios UTC y BOT (UTC−4)
          </p>
        </div>

        {/* BOTÓN DISPARADOR PARA DEMOSTRACIÓN DE EVALUACIÓN (RF3.02) */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={toggleSimuladorEmergencia}
            className={`min-h-[44px] px-4 py-2 text-xs font-bold rounded-lg border transition-all flex items-center gap-2 ${
              emergencia
                ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                : 'bg-white border-zinc-300 text-zinc-800 hover:bg-zinc-50 shadow-sm'
            }`}
            title="Activar o desactivar simulación de sismo en tiempo real para demostración docente"
          >
            <span>{emergencia ? '🔴 Desactivar Emergencia' : '🚨 Simular Sismo Tiempo Real'}</span>
          </button>
        </div>
      </header>

      {/* BANNER DE ALERTA ROJA EN TIEMPO REAL (RF3.02 / RNF07 / DISEÑO) */}
      {emergencia && eventoActivo && (
        <div className="bg-rose-600 text-white rounded-lg p-5 shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4 animate-in fade-in duration-300">
          <div className="flex items-start gap-3">
            <span className="text-2xl leading-none">🚨</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-extrabold tracking-wider bg-white/20 px-2 py-0.5 rounded">
                  Modo Emergencia Activo (RF3.02)
                </span>
                <span className="text-xs text-rose-200">Encuadre zonal automático</span>
              </div>
              <strong className="block text-lg font-bold mt-1">
                Sismo detectado en {eventoActivo.location}
              </strong>
              <p className="text-sm text-white/90 mt-0.5">
                Magnitud <strong>M {eventoActivo.magnitude.toFixed(1)} {eventoActivo.magnitudeType}</strong> · Profundidad {eventoActivo.depthKm.toFixed(1)} km · Hora Local: {fechaBot(eventoActivo.occurredAt)} BOT
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Link
              href={`/mapa/${eventoActivo.id}`}
              className="min-h-[44px] px-4 py-2 bg-white text-rose-700 font-bold text-xs rounded-lg hover:bg-rose-50 transition-colors flex items-center justify-center grow md:grow-0"
            >
              Ficha Técnica del Evento →
            </Link>
          </div>
        </div>
      )}

      {/* CUADRÍCULA PRINCIPAL: FILTROS + VISOR CARTOGRÁFICO */}
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* PANEL LATERAL DE FILTROS ESPACIOTEMPORALES (RF3.04) */}
        <aside className="space-y-5">
          <form
            onSubmit={enviar}
            className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="font-bold text-zinc-900 text-base">Filtros Espaciotemporales</h2>
              <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">RF3.04</span>
            </div>

            {/* Ubicación: Municipio */}
            <div className="space-y-1">
              <label htmlFor="filtro-municipio" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                Municipio
              </label>
              <select
                id="filtro-municipio"
                value={filtros.idMunicipio}
                onChange={(e) => {
                  campo('idMunicipio', e.target.value);
                  campo('idMacrodistrito', '');
                }}
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
              >
                <option value="">Todos los Municipios</option>
                {territorios.municipios.map((x) => (
                  <option key={x.idMunicipio} value={x.idMunicipio}>
                    {x.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Ubicación: Macrodistrito */}
            <div className="space-y-1">
              <label htmlFor="filtro-macro" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                Macrodistrito (GAMLP)
              </label>
              <select
                id="filtro-macro"
                value={filtros.idMacrodistrito}
                onChange={(e) => campo('idMacrodistrito', e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
              >
                <option value="">Todos los Macrodistritos</option>
                {macrodistritosFiltrados.map((x) => (
                  <option key={x.idMacrodistrito} value={x.idMacrodistrito}>
                    {x.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Referencia textual */}
            <div className="space-y-1">
              <label htmlFor="filtro-ubicacion" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                Referencia Geográfica
              </label>
              <input
                id="filtro-ubicacion"
                type="text"
                value={filtros.ubicacion}
                onChange={(e) => campo('ubicacion', e.target.value)}
                placeholder="Ej. Centro, Cotahuma, Sur..."
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
              />
            </div>

            {/* Intervalo de fechas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div className="space-y-1">
                <label htmlFor="filtro-desde" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Desde
                </label>
                <input
                  id="filtro-desde"
                  type="date"
                  value={filtros.fechaDesde}
                  onChange={(e) => campo('fechaDesde', e.target.value)}
                  className="w-full min-h-[44px] px-2 py-1.5 bg-white border border-zinc-300 rounded-lg text-xs text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="filtro-hasta" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Hasta
                </label>
                <input
                  id="filtro-hasta"
                  type="date"
                  value={filtros.fechaHasta ? filtros.fechaHasta.slice(0, 10) : ''}
                  onChange={(e) =>
                    campo('fechaHasta', e.target.value ? `${e.target.value}T23:59:59.999Z` : '')
                  }
                  className="w-full min-h-[44px] px-2 py-1.5 bg-white border border-zinc-300 rounded-lg text-xs text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
                />
              </div>
            </div>

            {/* Rango de magnitudes */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="filtro-magmin" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Mag. Mín
                </label>
                <input
                  id="filtro-magmin"
                  type="number"
                  step="0.1"
                  min="-2"
                  max="10"
                  placeholder="0.0"
                  value={filtros.magnitudMin}
                  onChange={(e) => campo('magnitudMin', e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="filtro-magmax" className="block text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Mag. Máx
                </label>
                <input
                  id="filtro-magmax"
                  type="number"
                  step="0.1"
                  min="-2"
                  max="10"
                  placeholder="9.9"
                  value={filtros.magnitudMax}
                  onChange={(e) => campo('magnitudMax', e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-300 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition-all"
                />
              </div>
            </div>

            {/* Botones de acción según Manual de Diseño */}
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="min-h-[44px] flex-1 px-4 py-2.5 bg-orange-500 text-white font-semibold rounded-lg hover:bg-orange-600 transition-colors focus:outline-none focus:ring-4 focus:ring-orange-500/20 text-sm shadow-sm"
              >
                Aplicar Filtros
              </button>
              <button
                type="button"
                onClick={() => cargar(1, true)}
                className="min-h-[44px] flex-1 px-4 py-2.5 bg-transparent border border-zinc-300 text-zinc-800 font-semibold rounded-lg hover:bg-zinc-50 transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-900/10 text-sm"
              >
                Restablecer
              </button>
            </div>
          </form>

          {/* TARJETA DE RESUMEN TÉCNICO */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Métricas del Catálogo Publicado
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-orange-600">
                {catalogo.paginacion.total}
              </span>
              <span className="text-sm font-semibold text-zinc-700">sismos verificados</span>
            </div>
            <p className="text-xs text-zinc-500 border-t border-zinc-100 pt-2 leading-relaxed">
              Exclusivamente eventos en estado <strong>&ldquo;Publicado&rdquo;</strong> auditados con parámetros San Calixto.
            </p>
          </div>
        </aside>

        {/* CONTENEDOR DEL VISOR CARTOGRÁFICO INTERACTIVO (RF3.01) */}
        <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm flex flex-col">
          {error && (
            <div className="bg-rose-50 border-b border-rose-200 p-4 text-sm text-rose-800 font-medium">
              ⚠️ {error}
            </div>
          )}

          <div className="relative grow min-h-[520px]">
            {emergencia && eventoActivo && (
              <div className="absolute left-4 top-4 z-[500] rounded-lg bg-rose-600 text-white px-3 py-1.5 text-xs font-bold shadow-md flex items-center gap-2 animate-pulse">
                <span>🔴</span>
                <span>Visor en Modo Alerta: proyectando ÚNICAMENTE el sismo activo en tiempo real</span>
              </div>
            )}
            {cargando && (
              <div className="absolute right-4 top-4 z-[500] rounded-lg bg-white/95 backdrop-blur-sm border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 shadow-sm flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
                Actualizando mapa...
              </div>
            )}
            <SeismicMap
              eventos={catalogo.mapaEventos}
              eventoActivo={emergencia ? eventoActivo : null}
            />
          </div>
        </section>
      </div>

      {/* LISTADO CRONOLÓGICO Y PAGINACIÓN EN SERVIDOR (RF3.03) */}
      <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-zinc-50/75">
          <div>
            <h2 className="font-bold text-zinc-900 text-lg">Catálogo Cronológico Oficial</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Orden cronológico descendente (más reciente primero) · Horas en tiempo UTC y hora local Bolivia (BOT, UTC−4)
            </p>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 shrink-0">
            Sismo Registrado
          </span>
        </div>

        {/* ESTADO VACÍO INFORMATIVO (RF3.03: 24 a 48 horas sin eventos) */}
        {vacioInformativo && (
          <div className="p-8 text-center bg-amber-50/50 border-b border-amber-200">
            <span className="text-2xl block mb-2">ℹ️</span>
            <h3 className="font-bold text-zinc-900 text-base mb-1">
              Sin eventos sísmicos en las últimas 24 a 48 horas
            </h3>
            <p className="text-sm text-zinc-600 max-w-xl mx-auto">
              No se han registrado sismos oficiales en el municipio de La Paz en la ventana reciente de 24–48 h. El catálogo histórico permanece accesible a través de los filtros de fecha.
            </p>
          </div>
        )}

        {/* LISTADO DE EVENTOS */}
        <div className="divide-y divide-zinc-200">
          {catalogo.eventos.map((e) => (
            <Link
              key={e.id}
              href={`/mapa/${e.id}`}
              className="grid gap-3 p-4 sm:p-5 text-left hover:bg-zinc-50/80 transition-colors sm:grid-cols-[130px_1fr_220px] sm:items-center group"
            >
              <div>
                <span className="text-lg font-black text-zinc-900 group-hover:text-orange-600 transition-colors">
                  M {e.magnitude.toFixed(1)} {e.magnitudeType}
                </span>
                <span className="block text-[11px] font-semibold text-zinc-500">
                  Hipocentro {e.depthKm.toFixed(1)} km
                </span>
              </div>

              <div>
                <strong className="text-zinc-900 text-sm font-bold block mb-1 group-hover:underline">
                  {e.location}
                </strong>
                <div className="flex flex-wrap items-center gap-2">
                  {badgeProfundidad(e.depthKm)}
                  {e.macroDistrict && (
                    <span className="text-xs text-zinc-600">
                      Macrodistrito {e.macroDistrict.name}
                    </span>
                  )}
                  <span className="text-xs text-zinc-500">
                    · {e.epicentralDistanceKm} km a Plaza Murillo
                  </span>
                </div>
              </div>

              <div className="text-xs sm:text-right space-y-0.5">
                <div className="font-semibold text-zinc-900">
                  BOT: {fechaBot(e.occurredAt)}
                </div>
                <div className="text-zinc-500">
                  UTC: {fechaUtc(e.occurredAt)}
                </div>
              </div>
            </Link>
          ))}

          {!cargando && catalogo.eventos.length === 0 && !vacioInformativo && (
            <div className="p-8 text-center text-zinc-500 text-sm">
              No se encontraron sismos publicados que coincidan con los criterios de búsqueda.
            </div>
          )}
        </div>

        {/* PAGINACIÓN EN SERVIDOR */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-zinc-200 p-4 gap-3 bg-zinc-50/50 text-sm">
          <div className="text-xs text-zinc-600">
            Mostrando página <strong>{catalogo.paginacion.pagina}</strong> de{' '}
            <strong>{catalogo.paginacion.totalPaginas}</strong> ({catalogo.paginacion.total} sismos totales)
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={catalogo.paginacion.pagina <= 1}
              onClick={() => cargar(catalogo.paginacion.pagina - 1)}
              className="min-h-[40px] px-4 py-1.5 rounded-lg border border-zinc-300 text-zinc-800 font-semibold text-xs hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={catalogo.paginacion.pagina >= catalogo.paginacion.totalPaginas}
              onClick={() => cargar(catalogo.paginacion.pagina + 1)}
              className="min-h-[40px] px-4 py-1.5 rounded-lg border border-zinc-300 text-zinc-800 font-semibold text-xs hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Siguiente →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}