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
  nombre: string;
}

interface SismoPublicadoOption {
  id: number;
  occurredAt: string;
  magnitude: number;
  magnitudeType: string;
  location: string;
}

interface ReporteAuditoriaItem {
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
    descripcion: string;
  } | null;
  ciudadano: { idUsuario: number; nombre: string } | null;
  sismoAsociado: {
    idSismo: number;
    magnitud: number;
    fechaHoraUtc: string;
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

export default function AuditoriaPage() {
  const [reportes, setReportes] = useState<ReporteAuditoriaItem[]>([]);
  const [resumen, setResumen] = useState({ pendientes: 0, validados: 0, rechazados: 0 });
  const [macrodistritos, setMacrodistritos] = useState<Macrodistrito[]>([]);
  const [sismosPublicados, setSismosPublicados] = useState<SismoPublicadoOption[]>([]);

  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [filtroMacro, setFiltroMacro] = useState<string>('');
  const [filtroSismo, setFiltroSismo] = useState<string>('');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [seleccionado, setSeleccionado] = useState<ReporteAuditoriaItem | null>(null);
  const [observacionRevision, setObservacionRevision] = useState('');
  const [idSismoAsociado, setIdSismoAsociado] = useState('');
  const [auditando, setAuditando] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const cargarReportes = useCallback(
    async (page: number) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          pagina: String(page),
          limite: '12',
        });
        if (filtroEstado) params.set('estado', filtroEstado);
        if (filtroMacro) params.set('idMacrodistrito', filtroMacro);
        if (filtroSismo) params.set('idSismo', filtroSismo);
        if (fechaDesde) params.set('fechaDesde', `${fechaDesde}T00:00:00Z`);
        if (fechaHasta) params.set('fechaHasta', `${fechaHasta}T23:59:59Z`);

        const data = await apiFetch<{
          reportes: ReporteAuditoriaItem[];
          paginacion: { pagina: number; totalPaginas: number };
          resumen: { pendientes: number; validados: number; rechazados: number };
        }>(`/reportes?${params.toString()}`);

        setReportes(data.reportes || []);
        setPagina(data.paginacion?.pagina || 1);
        setTotalPaginas(data.paginacion?.totalPaginas || 1);
        if (data.resumen) setResumen(data.resumen);
      } catch (err: any) {
        setError(err.message || 'No se pudo cargar la bandeja de reportes');
      } finally {
        setLoading(false);
      }
    },
    [filtroEstado, filtroMacro, filtroSismo, fechaDesde, fechaHasta],
  );

  useEffect(() => {
    Promise.all([
      apiFetch<{ macrodistritos: Macrodistrito[] }>('/public/sismos/territorios'),
      apiFetch<{ eventos: SismoPublicadoOption[] }>('/public/sismos?limite=20'),
    ])
      .then(([terr, sismos]) => {
        setMacrodistritos(terr.macrodistritos || []);
        setSismosPublicados(sismos.eventos || []);
      })
      .catch(() => {
        // Ignorar si catálogos secundarios fallan
      });
  }, []);

  useEffect(() => {
    cargarReportes(1);
  }, [cargarReportes]);

  const abrirModal = (r: ReporteAuditoriaItem) => {
    setSeleccionado(r);
    setObservacionRevision(r.revision?.observacionRevision || '');
    setIdSismoAsociado(r.sismoAsociado ? String(r.sismoAsociado.idSismo) : '');
    setModalError(null);
  };

  const emitirDictamen = async (estado: 'Validado' | 'Rechazado') => {
    if (!seleccionado) return;
    if (!observacionRevision.trim()) {
      setModalError('Debes ingresar una observación técnica para dictaminar el reporte.');
      return;
    }
    setAuditando(true);
    setModalError(null);

    try {
      const payload: Record<string, any> = {
        estado,
        observacionRevision: observacionRevision.trim(),
      };
      if (idSismoAsociado) {
        payload.idSismo = Number(idSismoAsociado);
      }

      const res = await apiFetch<{ mensaje: string }>(
        `/reportes/${seleccionado.idReporte}/auditar`,
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
        },
      );

      setToast(res.mensaje);
      setSeleccionado(null);
      cargarReportes(pagina);
    } catch (err: any) {
      setModalError(err.message || 'Error al registrar el dictamen');
    } finally {
      setAuditando(false);
    }
  };

  const limpiarFiltros = () => {
    setFiltroEstado('');
    setFiltroMacro('');
    setFiltroSismo('');
    setFechaDesde('');
    setFechaHasta('');
  };

  return (
    <ProtectedRoute requiredRoles={['Sismólogo', 'Administrador']}>
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">
              Auditoría y Validación de Reportes Ciudadanos
            </h1>
            <p className="text-sm text-zinc-500">
              Inspección técnica de reportes MMI, vinculación a eventos sísmicos y dictamen oficial (RF5.03).
            </p>
          </div>
          <Link href="/dashboard">
            <Button variant="outline" className="text-xs">
              ← Volver al Panel
            </Button>
          </Link>
        </div>

        {toast && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
            <span>✅ {toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs font-semibold hover:underline"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Resumen rápido */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              Pendientes de Revisión
            </span>
            <div className="text-3xl font-extrabold text-amber-600 mt-1">
              {resumen.pendientes}
            </div>
          </Card>
          <Card>
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              Reportes Validados
            </span>
            <div className="text-3xl font-extrabold text-emerald-600 mt-1">
              {resumen.validados}
            </div>
          </Card>
          <Card>
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              Reportes Rechazados
            </span>
            <div className="text-3xl font-extrabold text-rose-600 mt-1">
              {resumen.rechazados}
            </div>
          </Card>
        </div>

        {/* Filtros */}
        <Card title="Filtros de Búsqueda">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1 text-zinc-700">
                Estado
              </label>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              >
                <option value="">Todos</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Validado">Validado</option>
                <option value="Rechazado">Rechazado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-zinc-700">
                Macrodistrito
              </label>
              <select
                value={filtroMacro}
                onChange={(e) => setFiltroMacro(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              >
                <option value="">Todos</option>
                {macrodistritos.map((m) => (
                  <option key={m.idMacrodistrito} value={m.idMacrodistrito}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-zinc-700">
                Sismo Registrado
              </label>
              <select
                value={filtroSismo}
                onChange={(e) => setFiltroSismo(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              >
                <option value="">Todos</option>
                {sismosPublicados.map((s) => (
                  <option key={s.id} value={s.id}>
                    #{s.id} · {s.magnitude} {s.magnitudeType} · {s.location}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Desde"
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
            />
            <Input
              label="Hasta"
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
            />

            <Button variant="outline" onClick={limpiarFiltros} className="w-full text-xs">
              Limpiar filtros
            </Button>
          </div>
        </Card>

        {/* Bandeja */}
        <Card title="Bandeja de reportes recibidos">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-zinc-500 py-6 text-center">
              Cargando reportes ciudadanos...
            </p>
          ) : reportes.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 text-center">
              No se encontraron reportes con los filtros actuales.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <th className="p-3">ID</th>
                      <th className="p-3">Ciudadano</th>
                      <th className="p-3">Macrodistrito</th>
                      <th className="p-3">Intensidad MMI</th>
                      <th className="p-3">Sismo Asociado</th>
                      <th className="p-3">Fecha / Hora</th>
                      <th className="p-3">Estado</th>
                      <th className="p-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {reportes.map((r) => (
                      <tr key={r.idReporte} className="hover:bg-zinc-50">
                        <td className="p-3 font-mono text-xs">#{r.idReporte}</td>
                        <td className="p-3 text-zinc-800">
                          {r.ciudadano?.nombre || 'Anónimo'}
                        </td>
                        <td className="p-3 font-medium text-zinc-900">
                          {r.macrodistrito?.nombre || '—'}
                        </td>
                        <td className="p-3">
                          {r.intensidad ? (
                            <Badge variant={r.intensidad.grado >= 6 ? 'severe' : 'warning'}>
                              Grado {r.intensidad.numeroRomano} ({r.intensidad.nombre})
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-3 text-xs text-zinc-700">
                          {r.sismoAsociado
                            ? `#${r.sismoAsociado.idSismo} (${r.sismoAsociado.magnitud} · ${r.sismoAsociado.observacionReferencia || 'Sin ref.'})`
                            : 'Sin asociar'}
                        </td>
                        <td className="p-3 text-xs text-zinc-500">
                          {formatFechaBot(r.fechaReporte)}
                        </td>
                        <td className="p-3">
                          <Badge variant={badgeEstado(r.estado)}>{r.estado}</Badge>
                        </td>
                        <td className="p-3 text-right">
                          <Button
                            variant={r.estado === 'Pendiente' ? 'accent' : 'outline'}
                            className="text-xs py-1 px-3"
                            onClick={() => abrirModal(r)}
                          >
                            {r.estado === 'Pendiente' ? 'Revisar' : 'Ver detalle'}
                          </Button>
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
                      onClick={() => cargarReportes(pagina - 1)}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      className="text-xs"
                      disabled={pagina >= totalPaginas}
                      onClick={() => cargarReportes(pagina + 1)}
                    >
                      Siguiente
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Modal de Inspección y Dictamen */}
        {seleccionado && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900">
                    Inspección de Reporte #{seleccionado.idReporte}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {formatFechaBot(seleccionado.fechaReporte)} · {seleccionado.ciudadano?.nombre}
                  </p>
                </div>
                <Badge variant={badgeEstado(seleccionado.estado)}>
                  {seleccionado.estado}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                <div>
                  <span className="text-zinc-500 block">Macrodistrito</span>
                  <strong className="text-zinc-900">
                    {seleccionado.macrodistrito?.nombre || '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-500 block">Intensidad MMI</span>
                  <strong className="text-zinc-900">
                    {seleccionado.intensidad
                      ? `${seleccionado.intensidad.numeroRomano} - ${seleccionado.intensidad.nombre}`
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-500 block">Coordenadas (WGS 84)</span>
                  <strong className="font-mono text-zinc-900">
                    {seleccionado.latitud.toFixed(5)}, {seleccionado.longitud.toFixed(5)}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-500 block">Precisión GPS</span>
                  <strong className="text-zinc-900">
                    {seleccionado.precisionGpsM !== null
                      ? `±${seleccionado.precisionGpsM} m`
                      : 'Ingreso manual'}
                  </strong>
                </div>
              </div>

              {seleccionado.danos && seleccionado.danos.length > 0 && (
                <div className="text-sm bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                  <span className="text-xs font-semibold text-zinc-500 block mb-1.5">
                    Daños Reportados:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {seleccionado.danos.map((d) => (
                      <span
                        key={d}
                        className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {seleccionado.comentario && (
                <div className="text-sm bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                  <span className="text-xs font-semibold text-zinc-500 block mb-1">
                    Comentario del Ciudadano:
                  </span>
                  <p className="text-zinc-800">{seleccionado.comentario}</p>
                </div>
              )}

              {modalError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {modalError}
                </div>
              )}

              {seleccionado.estado === 'Pendiente' ? (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-zinc-700">
                      Asociar a Sismo Publicado (opcional)
                    </label>
                    <select
                      value={idSismoAsociado}
                      onChange={(e) => setIdSismoAsociado(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                    >
                      <option value="">Sin asociar (o pendiente de asociación)</option>
                      {sismosPublicados.map((s) => (
                        <option key={s.id} value={s.id}>
                          #{s.id} · {s.magnitude} {s.magnitudeType} · {s.location}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-zinc-700">
                      Observación Técnica del Sismólogo *
                    </label>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={observacionRevision}
                      onChange={(e) => setObservacionRevision(e.target.value)}
                      placeholder="Ej. Coherente con evento registrado en la cuenca; intensidad validada."
                      className="w-full p-3 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
                    />
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSeleccionado(null)}
                      disabled={auditando}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      variant="severe"
                      onClick={() => emitirDictamen('Rechazado')}
                      disabled={auditando}
                    >
                      Rechazar
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      onClick={() => emitirDictamen('Validado')}
                      disabled={auditando}
                    >
                      {auditando ? 'Guardando...' : 'Validar Reporte'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="text-xs bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-1">
                    <p>
                      <strong>Auditado por:</strong> {seleccionado.revision?.sismologo || '—'}
                    </p>
                    <p>
                      <strong>Fecha de revisión:</strong>{' '}
                      {seleccionado.revision?.fechaRevision
                        ? formatFechaBot(seleccionado.revision.fechaRevision)
                        : '—'}
                    </p>
                    <p>
                      <strong>Observación:</strong>{' '}
                      {seleccionado.revision?.observacionRevision || '—'}
                    </p>
                    {seleccionado.sismoAsociado && (
                      <p>
                        <strong>Sismo asociado:</strong> #{seleccionado.sismoAsociado.idSismo} (
                        {seleccionado.sismoAsociado.magnitud} ·{' '}
                        {seleccionado.sismoAsociado.observacionReferencia || 'Sin referencia'})
                      </p>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <Button variant="outline" onClick={() => setSeleccionado(null)}>
                      Cerrar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
