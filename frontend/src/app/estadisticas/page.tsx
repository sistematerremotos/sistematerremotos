'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import {
  SeccionFrecuencia,
  SeccionMacrodistritos,
  SeccionParticipacion,
  SeccionProfundidad,
  SeccionResumen,
} from '../../components/estadisticas/Secciones';
import { apiFetch, getStoredUser } from '../../lib/api';
import {
  Dashboard,
  Territorios,
  aQuery,
} from '../../lib/estadisticas';

const filtrosIniciales = {
  fechaDesde: '',
  fechaHasta: '',
  idMacrodistrito: '',
  magnitudMin: '',
  magnitudMax: '',
  clasificacionProfundidad: '',
  agrupacion: 'mes',
};


const selectClass =
  'w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 text-sm';

const alertaError = 'p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm';

export default function EstadisticasPublicasPage() {
  const [filtros, setFiltros] = useState(filtrosIniciales);
  const [aplicados, setAplicados] = useState(filtrosIniciales);
  const [datos, setDatos] = useState<Dashboard | null>(null);
  const [territorios, setTerritorios] = useState<Territorios | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [puedeInformes, setPuedeInformes] = useState(false);


  useEffect(() => {
    const roles: string[] = getStoredUser()?.roles ?? [];
    setPuedeInformes(roles.includes('Sismólogo') || roles.includes('Administrador'));
    apiFetch<Territorios>('/public/sismos/territorios').then(setTerritorios).catch(() => setTerritorios(null));
  }, []);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    apiFetch<Dashboard>(`/public/estadisticas/dashboard${aQuery(aplicados)}`)
      .then((d) => {
        if (activo) setDatos(d);
      })
      .catch((e: Error) => {
        if (activo) setError(e.message || 'No se pudieron cargar las estadísticas');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [aplicados]);

  const actualizar = (campo: keyof typeof filtrosIniciales, valor: string) =>
    setFiltros((actual) => ({ ...actual, [campo]: valor }));

  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    if (filtros.fechaDesde && filtros.fechaHasta && filtros.fechaDesde > filtros.fechaHasta) {
      setError('La fecha inicial no puede ser posterior a la fecha final');
      return;
    }
    if (filtros.magnitudMin && filtros.magnitudMax && Number(filtros.magnitudMin) > Number(filtros.magnitudMax)) {
      setError('La magnitud mínima no puede ser mayor que la máxima');
      return;
    }
    setAplicados(filtros);
  };

  const restablecer = () => {
    setFiltros(filtrosIniciales);
    setAplicados(filtrosIniciales);
  };


  const enlaceInformes = (() => {
    const params = new URLSearchParams();
    if (aplicados.fechaDesde) params.set('periodoInicio', aplicados.fechaDesde);
    if (aplicados.fechaHasta) params.set('periodoFin', aplicados.fechaHasta);
    if (aplicados.idMacrodistrito) params.set('idMacrodistrito', aplicados.idMacrodistrito);
    if (aplicados.magnitudMin) params.set('magnitudMin', aplicados.magnitudMin);
    if (aplicados.magnitudMax) params.set('magnitudMax', aplicados.magnitudMax);
    if (aplicados.clasificacionProfundidad) params.set('clasificacionProfundidad', aplicados.clasificacionProfundidad);
    if (aplicados.agrupacion) params.set('agrupacion', aplicados.agrupacion);
    const query = params.toString();
    return `/estadisticas/informes${query ? `?${query}` : ''}`;
  })();

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <p className="text-xs text-zinc-500 mb-1">Acceso público</p>
          <h1 className="text-2xl font-bold text-zinc-900">Estadísticas de actividad sísmica</h1>
          <p className="text-sm text-zinc-500">
            Indicadores de Bolivia calculados con los eventos del catálogo en estado “Publicado” y los reportes
            ciudadanos de intensidad percibida.
          </p>
        </div>
        {puedeInformes && (
          <Link href={enlaceInformes}>
            <Button variant="accent">Generar informe →</Button>
          </Link>
        )}
      </div>

      <Card title="Filtros">
        <form onSubmit={aplicar}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4">
            <Input label="Fecha desde" type="date" value={filtros.fechaDesde} onChange={(e) => actualizar('fechaDesde', e.target.value)} />
            <Input label="Fecha hasta" type="date" value={filtros.fechaHasta} onChange={(e) => actualizar('fechaHasta', e.target.value)} />
            <Input label="Magnitud mínima" type="number" min="-2" max="10" step="0.1" value={filtros.magnitudMin} onChange={(e) => actualizar('magnitudMin', e.target.value)} />
            <Input label="Magnitud máxima" type="number" min="-2" max="10" step="0.1" value={filtros.magnitudMax} onChange={(e) => actualizar('magnitudMax', e.target.value)} />
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="macro">Macrodistrito</label>
              <select id="macro" className={selectClass} value={filtros.idMacrodistrito} onChange={(e) => actualizar('idMacrodistrito', e.target.value)}>
                <option value="">Todos</option>
                {territorios?.macrodistritos.map((m) => (
                  <option key={m.idMacrodistrito} value={m.idMacrodistrito}>{m.nombre}</option>
                ))}
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="prof">Profundidad focal</label>
              <select id="prof" className={selectClass} value={filtros.clasificacionProfundidad} onChange={(e) => actualizar('clasificacionProfundidad', e.target.value)}>
                <option value="">Todas</option>
                <option value="SUPERFICIAL">Superficial (0–30 km)</option>
                <option value="INTERMEDIA">Intermedia (31–70 km)</option>
                <option value="PROFUNDA">Profunda (&gt;70 km)</option>
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="agr">Agrupar frecuencia por</label>
              <select id="agr" className={selectClass} value={filtros.agrupacion} onChange={(e) => actualizar('agrupacion', e.target.value)}>
                <option value="dia">Día</option>
                <option value="mes">Mes</option>
                <option value="anio">Año</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={restablecer}>Restablecer filtros</Button>
            <Button type="submit">Aplicar filtros</Button>
          </div>
        </form>
      </Card>

      {error && <div className={alertaError}>{error}</div>}

      {cargando && !datos ? (
        <div className="py-16 text-center text-sm text-zinc-500">Calculando estadísticas...</div>
      ) : (
        datos && (
          <div className={`space-y-6 transition-opacity ${cargando ? 'opacity-60' : ''}`}>
            <SeccionResumen resumen={datos.resumen} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SeccionProfundidad profundidad={datos.profundidad} />
              <SeccionFrecuencia frecuencia={datos.frecuencia} />
            </div>
            <SeccionMacrodistritos data={datos.macrodistritos} />
            <SeccionParticipacion participacion={datos.participacion} />
            <p className="text-xs text-zinc-400 text-right">
              Actualizado: {new Date(datos.generadoEn).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })} (hora de Bolivia)
            </p>
          </div>
        )
      )}


      <p className="text-xs text-zinc-500 border-t border-zinc-200 pt-4">
        Análisis exclusivamente estadístico e histórico. No constituye una predicción de futuros terremotos.
      </p>
    </div>
  );
}
