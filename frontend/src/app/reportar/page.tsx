'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { apiFetch } from '../../lib/api';

interface Macrodistrito {
  idMacrodistrito: number;
  idMunicipio: number;
  nombre: string;
}

interface IntensidadMmi {
  idIntensidad: number;
  grado: number;
  numeroRomano: string;
  nombre: string;
  descripcion: string;
}

interface SismoPublicoOption {
  codigoEvento: string;
  occurredAt: string;
  magnitude: number;
  magnitudeType: string;
  depthKm: number;
  location: string;
  macroDistrict: { id: number; name: string } | null;
}

const OPCIONES_DANOS = [
  'Sin daños visibles',
  'Caída de objetos',
  'Grietas en paredes',
  'Ventanas o vidrios rotos',
  'Cortes de energía o agua',
  'Daño estructural',
];

interface ReporteItem {
  idReporte: number;
  fechaReporte: string;
  latitud: number;
  longitud: number;
  precisionGpsM: number | null;
  danos: string[];
  comentario: string | null;
  estado: 'Pendiente' | 'Validado' | 'Rechazado' | string;
  macrodistrito: { idMacrodistrito: number; nombre: string } | null;
  intensidad: {
    idIntensidad: number;
    grado: number;
    numeroRomano: string;
    nombre: string;
  } | null;
  sismoAsociado: {
    idSismo: number;
    magnitud: number;
    observacionReferencia: string | null;
  } | null;
  revision: {
    fechaRevision: string;
    observacionRevision: string | null;
    sismologo: string | null;
  } | null;
}

function badgeEstado(estado: string): 'warning' | 'success' | 'severe' | 'info' {
  if (estado === 'Validado') return 'success';
  if (estado === 'Rechazado') return 'severe';
  if (estado === 'Pendiente') return 'warning';
  return 'info';
}

function formatFechaBot(iso: string): string {
  return (
    new Date(iso).toLocaleString('es-BO', {
      timeZone: 'America/La_Paz',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' BOT'
  );
}

export default function ReportarPage() {
  const [macrodistritos, setMacrodistritos] = useState<Macrodistrito[]>([]);
  const [intensidades, setIntensidades] = useState<IntensidadMmi[]>([]);
  const [sismosPublicos, setSismosPublicos] = useState<SismoPublicoOption[]>([]);
  const [catalogosError, setCatalogosError] = useState<string | null>(null);

  const [idMacrodistrito, setIdMacrodistrito] = useState<string>('');
  const [codigoSismo, setCodigoSismo] = useState<string>('');
  const [idIntensidad, setIdIntensidad] = useState<string>('');
  const [danosSeleccionados, setDanosSeleccionados] = useState<string[]>([]);
  const [latitud, setLatitud] = useState<string>('-16.495700');
  const [longitud, setLongitud] = useState<string>('-68.133600');
  const [precisionGpsM, setPrecisionGpsM] = useState<string>('');
  const [gpsStatus, setGpsStatus] = useState<string>('Ubicación por defecto (Centro La Paz). Puedes capturar tu GPS.');
  const [capturingGps, setCapturingGps] = useState(false);
  const [comentario, setComentario] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    idReporte: number;
    consensoAlcanzado?: boolean;
  } | null>(null);

  const [misReportes, setMisReportes] = useState<ReporteItem[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);

  const cargarMisReportes = useCallback(async (page: number) => {
    setLoadingHistorial(true);
    try {
      const data = await apiFetch<{
        reportes: ReporteItem[];
        paginacion: { pagina: number; totalPaginas: number };
      }>(`/reportes/mis-reportes?pagina=${page}&limite=5`);
      setMisReportes(data.reportes || []);
      setPagina(data.paginacion?.pagina || 1);
      setTotalPaginas(data.paginacion?.totalPaginas || 1);
    } catch {
      // Silenciar si falla carga inicial de historial
    } finally {
      setLoadingHistorial(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ macrodistritos: Macrodistrito[] }>('/public/sismos/territorios'),
      apiFetch<IntensidadMmi[]>('/reportes/intensidades'),
      apiFetch<{ eventos: SismoPublicoOption[] }>('/public/sismos?limite=30'),
    ])
      .then(([terr, ints, sismos]) => {
        if (!active) return;
        const macros = terr.macrodistritos || [];
        setMacrodistritos(macros);
        if (macros.length > 0) setIdMacrodistrito(String(macros[0].idMacrodistrito));

        const listaInt = ints || [];
        setIntensidades(listaInt);
        const defecto = listaInt.find((i) => i.grado === 4) || listaInt[0];
        if (defecto) setIdIntensidad(String(defecto.idIntensidad));

        setSismosPublicos(sismos.eventos || []);
      })
      .catch((err: any) => {
        if (active) setCatalogosError(err.message || 'No se pudieron cargar los catálogos');
      });

    cargarMisReportes(1);
    return () => {
      active = false;
    };
  }, [cargarMisReportes]);

  const capturarGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Tu navegador no soporta geolocalización. Ingresa las coordenadas manualmente.');
      return;
    }
    setCapturingGps(true);
    setGpsStatus('Obteniendo ubicación GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitud(pos.coords.latitude.toFixed(6));
        setLongitud(pos.coords.longitude.toFixed(6));
        setPrecisionGpsM(pos.coords.accuracy ? pos.coords.accuracy.toFixed(2) : '');
        setGpsStatus(
          `GPS capturado (precisión ±${Math.round(pos.coords.accuracy || 0)} m).`,
        );
        setCapturingGps(false);
      },
      (err) => {
        setGpsStatus(
          `No se pudo obtener GPS (${err.message}). Puedes ajustar las coordenadas manualmente.`,
        );
        setCapturingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const toggleDano = (dano: string) => {
    setDanosSeleccionados((prev) =>
      prev.includes(dano) ? prev.filter((item) => item !== dano) : [...prev, dano],
    );
  };

  const sismosDeZona = sismosPublicos.filter(
    (s) => s.macroDistrict && String(s.macroDistrict.id) === idMacrodistrito,
  );
  const opcionesSismo = sismosDeZona.length > 0 ? sismosDeZona : sismosPublicos;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      const payload: Record<string, any> = {
        idMacrodistrito: Number(idMacrodistrito),
        idIntensidad: Number(idIntensidad),
        latitud: Number(latitud),
        longitud: Number(longitud),
      };
      if (codigoSismo) {
        payload.codigoSismo = codigoSismo;
      }
      if (danosSeleccionados.length > 0) {
        payload.danos = danosSeleccionados;
      }
      if (precisionGpsM.trim() !== '') {
        payload.precisionGpsM = Number(precisionGpsM);
      }
      if (comentario.trim() !== '') {
        payload.comentario = comentario.trim();
      }

      const res = await apiFetch<{
        reporte: { idReporte: number };
        consenso?: { consensoAlcanzado: boolean };
      }>('/reportes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setSubmittedInfo({
        idReporte: res.reporte.idReporte,
        consensoAlcanzado: res.consenso?.consensoAlcanzado,
      });
      setComentario('');
      setDanosSeleccionados([]);
      setCodigoSismo('');
      cargarMisReportes(1);
    } catch (err: any) {
      setSubmitError(err.message || 'No se pudo enviar el reporte');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">
              Reportar Percepción Sísmica Ciudadana
            </h1>
            <p className="text-sm text-zinc-500">
              Captura de reportes de intensidad en superficie bajo la Escala de Mercalli Modificada (MMI) y coordenadas WGS 84.
            </p>
          </div>
          <Link href="/dashboard">
            <Button variant="outline" className="text-xs">
              ← Volver al Panel
            </Button>
          </Link>
        </div>

        {catalogosError && (
          <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {catalogosError}
          </div>
        )}

        {submittedInfo ? (
          <Card>
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-3">
              <span className="text-4xl block">✅</span>
              <h2 className="text-lg font-bold text-emerald-900">
                ¡Reporte #{submittedInfo.idReporte} Registrado con Éxito!
              </h2>
              <p className="text-sm text-emerald-800 max-w-lg mx-auto">
                Tu reporte quedó guardado en estado <strong>Pendiente</strong> y será auditado por un sismólogo antes de asociarse al catálogo oficial (RF5.02 / RF5.03).
              </p>
              {submittedInfo.consensoAlcanzado && (
                <p className="text-xs font-semibold text-orange-700 bg-orange-50 border border-orange-200 rounded-md px-3 py-1.5 inline-block">
                  Se alcanzó el umbral de consenso ciudadano en tu zona; se notificó al equipo sismológico.
                </p>
              )}
              <div>
                <Button
                  variant="outline"
                  onClick={() => setSubmittedInfo(null)}
                  className="text-xs mt-2"
                >
                  Enviar otro reporte
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <Card title="Formulario de reporte técnico (RF5.01)">
            {submitError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-zinc-900">
                    Macrodistrito de Percepción *
                  </label>
                  <select
                    value={idMacrodistrito}
                    onChange={(e) => setIdMacrodistrito(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                  >
                    {macrodistritos.map((m) => (
                      <option key={m.idMacrodistrito} value={m.idMacrodistrito}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-zinc-900">
                    Intensidad Percibida (Escala MMI) *
                  </label>
                  <select
                    value={idIntensidad}
                    onChange={(e) => setIdIntensidad(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                  >
                    {intensidades.map((i) => (
                      <option key={i.idIntensidad} value={i.idIntensidad}>
                        {i.numeroRomano} - {i.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {idIntensidad && (
                <p className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2">
                  {intensidades.find((i) => String(i.idIntensidad) === idIntensidad)?.descripcion}
                </p>
              )}

              <div>
                <label className="block text-sm font-semibold mb-1.5 text-zinc-900">
                  Sismo Percibido {sismosDeZona.length > 0 ? '(eventos en tu macrodistrito)' : '(eventos recientes publicados)'}
                </label>
                <select
                  value={codigoSismo}
                  onChange={(e) => setCodigoSismo(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                >
                  <option value="">No estoy seguro / Reporte general sin evento específico</option>
                  {opcionesSismo.map((s) => (
                    <option key={s.codigoEvento} value={s.codigoEvento}>
                      {formatFechaBot(s.occurredAt)} · {s.magnitude.toFixed(1)} {s.magnitudeType} ·{' '}
                      {s.macroDistrict?.name || s.location} (Prof. {s.depthKm} km)
                    </option>
                  ))}
                </select>
                <p className="text-xs text-zinc-500 mt-1">
                  Selecciona el evento según fecha, magnitud y zona percibida.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 text-zinc-900">
                  Daños Observados (puedes marcar varios)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {OPCIONES_DANOS.map((dano) => {
                    const activo = danosSeleccionados.includes(dano);
                    return (
                      <label
                        key={dano}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                          activo
                            ? 'bg-orange-50 border-orange-400 text-zinc-900 font-medium'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={activo}
                          onChange={() => toggleDano(dano)}
                          className="accent-orange-500 w-4 h-4"
                        />
                        <span>{dano}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Geolocalización WGS 84 */}
              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">
                      Ubicación Geográfica (WGS 84)
                    </p>
                    <p className="text-xs text-zinc-500">{gpsStatus}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={capturarGps}
                    disabled={capturingGps}
                    className="text-xs whitespace-nowrap"
                  >
                    {capturingGps ? 'Capturando GPS...' : '📍 Usar mi ubicación GPS'}
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    label="Latitud *"
                    type="number"
                    step="0.000001"
                    min="-90"
                    max="90"
                    value={latitud}
                    onChange={(e) => setLatitud(e.target.value)}
                    required
                  />
                  <Input
                    label="Longitud *"
                    type="number"
                    step="0.000001"
                    min="-180"
                    max="180"
                    value={longitud}
                    onChange={(e) => setLongitud(e.target.value)}
                    required
                  />
                  <Input
                    label="Precisión GPS (m)"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Opcional"
                    value={precisionGpsM}
                    onChange={(e) => setPrecisionGpsM(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5 text-zinc-900">
                  Comentario u Observaciones Adicionales
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                  placeholder="Describe lo que sentiste, ruidos subterráneos, objetos caídos, daños visibles, etc..."
                  className="w-full p-3 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="accent"
                  className="w-full"
                  disabled={submitting || !idMacrodistrito || !idIntensidad}
                >
                  {submitting ? 'Enviando reporte...' : 'Enviar Reporte Ciudadano'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Historial del ciudadano */}
        <Card title="Mis Reportes Enviados">
          {loadingHistorial ? (
            <p className="text-sm text-zinc-500 py-4">Cargando historial...</p>
          ) : misReportes.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">
              Aún no enviaste ningún reporte ciudadano.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <th className="p-3">ID</th>
                      <th className="p-3">Macrodistrito</th>
                      <th className="p-3">Intensidad y Daños</th>
                      <th className="p-3">Fecha</th>
                      <th className="p-3">Estado</th>
                      <th className="p-3">Observación Técnica</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {misReportes.map((r) => (
                      <tr key={r.idReporte} className="hover:bg-zinc-50">
                        <td className="p-3 font-mono text-xs">#{r.idReporte}</td>
                        <td className="p-3 font-medium text-zinc-900">
                          {r.macrodistrito?.nombre || '—'}
                        </td>
                        <td className="p-3 text-xs space-y-1">
                          <div>
                            {r.intensidad
                              ? `${r.intensidad.numeroRomano} (${r.intensidad.nombre})`
                              : '—'}
                          </div>
                          {r.danos && r.danos.length > 0 && (
                            <div className="text-[11px] text-zinc-500">
                              {r.danos.join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-xs text-zinc-500">
                          {formatFechaBot(r.fechaReporte)}
                        </td>
                        <td className="p-3">
                          <Badge variant={badgeEstado(r.estado)}>{r.estado}</Badge>
                        </td>
                        <td className="p-3 text-xs text-zinc-600 max-w-xs truncate">
                          {r.revision?.observacionRevision || 'En espera de revisión'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPaginas > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-zinc-500">
                    Página {pagina} de {totalPaginas}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="text-xs"
                      disabled={pagina <= 1}
                      onClick={() => cargarMisReportes(pagina - 1)}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      className="text-xs"
                      disabled={pagina >= totalPaginas}
                      onClick={() => cargarMisReportes(pagina + 1)}
                    >
                      Siguiente
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </ProtectedRoute>
  );
}
