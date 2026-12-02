'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from '../../../components/auth/ProtectedRoute';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { ConstructorInforme } from '../../../components/estadisticas/ConstructorInforme';
import { apiFetch, getStoredUser } from '../../../lib/api';
import {
  Analisis,
  InformeDetalle,
  ListadoInformes,
  Resultados,
  SeccionId,
  Territorios,
  conclusionesSugeridas,
  descargarArchivo,
  fmt,
  fmtBytes,
  seccionesDisponibles,
} from '../../../lib/estadisticas';

const FORMATOS = [
  { codigo: 'PDF', ext: 'pdf' },
  { codigo: 'CSV', ext: 'csv' },
  { codigo: 'XLSX', ext: 'xlsx' },
] as const;

const TIPOS_ESTADISTICA: Array<{ valor: string; etiqueta: string }> = [
  { valor: 'GENERAL', etiqueta: 'General (todos los indicadores)' },
  { valor: 'ACTIVIDAD', etiqueta: 'Actividad sísmica en el tiempo' },
  { valor: 'PROFUNDIDAD', etiqueta: 'Profundidad focal' },
  { valor: 'MACRODISTRITO', etiqueta: 'Distribución por macrodistrito' },
  { valor: 'PARTICIPACION', etiqueta: 'Participación ciudadana (MMI)' },
];

const selectClass =
  'w-full min-h-[44px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 text-sm';
const textareaClass =
  'w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 text-sm';
const alertaError = 'p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm';
const alertaOk = 'p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm';

interface FormInforme {
  titulo: string;
  tipoInforme: 'TECNICO' | 'ADMINISTRATIVO';
  tipoEstadistica: string;
  periodoInicio: string;
  periodoFin: string;
  idMunicipio: string;
  idMacrodistrito: string;
  magnitudMin: string;
  magnitudMax: string;
  clasificacionProfundidad: string;
  observaciones: string;
  conclusionesTecnicas: string;
  recomendaciones: string;
}

const formularioInicial = (esSismologo: boolean): FormInforme => ({
  titulo: '',
  tipoInforme: esSismologo ? 'TECNICO' : 'ADMINISTRATIVO',
  tipoEstadistica: 'GENERAL',
  periodoInicio: '',
  periodoFin: '',
  idMunicipio: '',
  idMacrodistrito: '',
  magnitudMin: '',
  magnitudMax: '',
  clasificacionProfundidad: '',
  observaciones: '',
  conclusionesTecnicas: '',
  recomendaciones: '',
});

function aPayload(f: FormInforme, esSismologo: boolean) {
  const p: Record<string, unknown> = {
    titulo: f.titulo.trim(),
    tipoInforme: esSismologo ? f.tipoInforme : 'ADMINISTRATIVO',
    tipoEstadistica: f.tipoEstadistica,
    periodoInicio: f.periodoInicio,
    periodoFin: f.periodoFin,
  };
  if (f.idMunicipio) p.idMunicipio = Number(f.idMunicipio);
  if (f.idMacrodistrito) p.idMacrodistrito = Number(f.idMacrodistrito);
  if (f.magnitudMin !== '') p.magnitudMin = Number(f.magnitudMin);
  if (f.magnitudMax !== '') p.magnitudMax = Number(f.magnitudMax);
  if (f.clasificacionProfundidad) p.clasificacionProfundidad = f.clasificacionProfundidad;
  if (esSismologo) {
    if (f.observaciones.trim()) p.observaciones = f.observaciones.trim();
    if (f.conclusionesTecnicas.trim()) p.conclusionesTecnicas = f.conclusionesTecnicas.trim();
    if (f.recomendaciones.trim()) p.recomendaciones = f.recomendaciones.trim();
  }
  return p;
}

/** Campos que solo cambian el texto del informe: no invalidan la vista previa calculada. */
const CAMPOS_DE_TEXTO: Array<keyof FormInforme> = ['titulo', 'observaciones', 'conclusionesTecnicas', 'recomendaciones'];

function filtrosComoTexto(f: {
  municipio?: string | null;
  macrodistrito?: string | null;
  magnitudMin?: number | null;
  magnitudMax?: number | null;
  clasificacionProfundidad?: string | null;
}): string[] {
  const t: string[] = [];
  if (f.municipio) t.push(`Municipio: ${f.municipio}`);
  if (f.macrodistrito) t.push(`Macrodistrito: ${f.macrodistrito}`);
  if (f.magnitudMin != null || f.magnitudMax != null) {
    t.push(`Magnitud: ${f.magnitudMin != null ? fmt(f.magnitudMin) : '…'} – ${f.magnitudMax != null ? fmt(f.magnitudMax) : '…'}`);
  }
  if (f.clasificacionProfundidad) t.push(`Profundidad: ${f.clasificacionProfundidad.toLowerCase()}`);
  return t;
}

export default function InformesPage() {
  return (
    <ProtectedRoute requiredRoles={['Sismólogo', 'Administrador']}>
      <ContenidoInformes />
    </ProtectedRoute>
  );
}

function ContenidoInformes() {
  const [esSismologo] = useState<boolean>(() => !!getStoredUser()?.roles?.includes('Sismólogo'));

  const [nombreUsuario] = useState<string>(() => {
    const u = getStoredUser();
    return u ? `${u.nombre ?? ''} ${u.apellidos ?? ''}`.trim() : '';
  });

  const [form, setForm] = useState<FormInforme>(() => formularioInicial(esSismologo));
  const [territorios, setTerritorios] = useState<Territorios | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<Resultados | null>(null);
  const [analisisPrevia, setAnalisisPrevia] = useState<Analisis | null>(null);
  // Gráficos (secciones) incluidos en el informe. No se guarda en la base de datos:
  // viaja al exportar y solo afecta al documento generado.
  const [seleccion, setSeleccion] = useState<SeccionId[]>([]);
  const [procesando, setProcesando] = useState<'previsualizar' | 'guardar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [listado, setListado] = useState<ListadoInformes | null>(null);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);
  const [cargandoLista, setCargandoLista] = useState(true);

  const [detalle, setDetalle] = useState<InformeDetalle | null>(null);
  const [descargando, setDescargando] = useState<string | null>(null);

  useEffect(() => {
    // Recupera los filtros aplicados en el dashboard para no solicitarlos nuevamente.
    const params = new URLSearchParams(window.location.search);
    setForm((actual) => ({
      ...actual,
      periodoInicio: params.get('periodoInicio') || actual.periodoInicio,
      periodoFin: params.get('periodoFin') || actual.periodoFin,
      idMacrodistrito: params.get('idMacrodistrito') || actual.idMacrodistrito,
      magnitudMin: params.get('magnitudMin') || actual.magnitudMin,
      magnitudMax: params.get('magnitudMax') || actual.magnitudMax,
      clasificacionProfundidad: params.get('clasificacionProfundidad') || actual.clasificacionProfundidad,
    }));
    apiFetch<Territorios>('/public/sismos/territorios').then(setTerritorios).catch(() => setTerritorios(null));
  }, []);

  useEffect(() => {
    let activo = true;
    setCargandoLista(true);
    apiFetch<ListadoInformes>(`/informes?pagina=${pagina}&limite=10`)
      .then((d) => {
        if (activo) setListado(d);
      })
      .catch((e: Error) => {
        if (activo) setError(e.message);
      })
      .finally(() => {
        if (activo) setCargandoLista(false);
      });
    return () => {
      activo = false;
    };
  }, [pagina, recarga]);

  const actualizar = <K extends keyof FormInforme>(campo: K, valor: FormInforme[K]) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
    if (!CAMPOS_DE_TEXTO.includes(campo)) {
      setVistaPrevia(null);
      setAnalisisPrevia(null);
    }
  };

  const descartarVistaPrevia = () => {
    setVistaPrevia(null);
    setAnalisisPrevia(null);
  };

  const macrosVisibles = (territorios?.macrodistritos ?? []).filter(
    (m) => !form.idMunicipio || String(m.idMunicipio) === form.idMunicipio,
  );

  const validar = (): string | null => {
    if (!form.titulo.trim()) return 'El título del informe es obligatorio';
    if (!form.periodoInicio || !form.periodoFin) return 'Indique el período de análisis (inicio y fin)';
    if (form.periodoFin < form.periodoInicio) return 'El fin del período no puede ser anterior al inicio';
    if (form.magnitudMin !== '' && form.magnitudMax !== '' && Number(form.magnitudMax) < Number(form.magnitudMin)) {
      return 'La magnitud máxima no puede ser menor que la mínima';
    }
    return null;
  };

  const previsualizar = async () => {
    setError(null);
    setExito(null);
    const problema = validar();
    if (problema) return setError(problema);
    setProcesando('previsualizar');
    try {
      const r = await apiFetch<{ resultados: Resultados; analisis: Analisis }>('/informes/previsualizar', {
        method: 'POST',
        body: JSON.stringify(aPayload(form, esSismologo)),
      });
      setVistaPrevia(r.resultados);
      setAnalisisPrevia(r.analisis);
      setSeleccion(seccionesDisponibles(r.resultados)); // informe completo por defecto; el usuario quita lo que no quiera
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo calcular la previsualización');
    } finally {
      setProcesando(null);
    }
  };

  const guardar = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    setExito(null);
    const problema = validar();
    if (problema) return setError(problema);
    setProcesando('guardar');
    try {
      const creado = await apiFetch<InformeDetalle>('/informes', {
        method: 'POST',
        body: JSON.stringify(aPayload(form, esSismologo)),
      });
      setExito(`Informe #${creado.idInforme} guardado. Ya puede exportarlo en PDF, CSV o XLSX con los gráficos seleccionados.`);
      setDetalle(creado); // la selección de gráficos se conserva
      descartarVistaPrevia();
      setForm(formularioInicial(esSismologo));
      setPagina(1);
      setRecarga((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el informe');
    } finally {
      setProcesando(null);
    }
  };

  /** `conservarSeleccion`: al refrescar tras exportar no se reinicia lo que el usuario quitó/añadió. */
  const abrirDetalle = useCallback(async (id: number, conservarSeleccion = false) => {
    setError(null);
    try {
      const d = await apiFetch<InformeDetalle>(`/informes/${id}`);
      setDetalle(d);
      if (!conservarSeleccion) setSeleccion(seccionesDisponibles(d.resultados));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el informe');
    }
  }, []);

  /** `secciones` omitido = el documento incluye todos los gráficos (botones del historial). */
  const exportar = async (id: number, formato: (typeof FORMATOS)[number], secciones?: SeccionId[]) => {
    const clave = `exp-${id}-${formato.codigo}`;
    setDescargando(clave);
    setError(null);
    try {
      await descargarArchivo(
        `/informes/${id}/exportar?formato=${formato.codigo}`,
        'POST',
        `informe_${id}.${formato.ext}`,
        secciones ? { secciones } : undefined,
      );
      setRecarga((n) => n + 1);
      if (detalle?.idInforme === id) await abrirDetalle(id, true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo exportar el informe');
    } finally {
      setDescargando(null);
    }
  };

  const redescargar = async (idDocumento: number, nombre: string) => {
    const clave = `doc-${idDocumento}`;
    setDescargando(clave);
    setError(null);
    try {
      await descargarArchivo(`/informes/documentos/${idDocumento}/descargar`, 'GET', nombre);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo descargar el documento');
    } finally {
      setDescargando(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <p className="text-xs text-zinc-500 mb-1">Reportes y estadísticas · {esSismologo ? 'Sismólogo' : 'Administrador'}</p>
          <h1 className="text-2xl font-bold text-zinc-900">Informes estadísticos</h1>
          <p className="text-sm text-zinc-500">
            {esSismologo
              ? 'Defina los parámetros, revise la vista previa, seleccione los gráficos y genere documentos PDF, CSV o XLSX.'
              : 'Consulte los informes elaborados por los Sismólogos y descargue los documentos que ya fueron generados.'}
          </p>
        </div>
        <Link href="/estadisticas">
          <Button variant="outline" className="text-xs">← Ver dashboard público</Button>
        </Link>
      </div>

      {error && <div className={alertaError}>{error}</div>}
      {exito && <div className={alertaOk}>{exito}</div>}

      {esSismologo && <Card title="Nuevo informe">
        <form onSubmit={guardar}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4">
            <div className="sm:col-span-2">
              <Input label="Título del informe" maxLength={200} placeholder="Ej.: Actividad sísmica de La Paz, gestión 2026" value={form.titulo} onChange={(e) => actualizar('titulo', e.target.value)} />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="tipoInforme">Tipo de informe</label>
              <select id="tipoInforme" className={selectClass} value={esSismologo ? form.tipoInforme : 'ADMINISTRATIVO'} disabled={!esSismologo} onChange={(e) => actualizar('tipoInforme', e.target.value as FormInforme['tipoInforme'])}>
                {esSismologo && <option value="TECNICO">Técnico</option>}
                <option value="ADMINISTRATIVO">Administrativo</option>
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="tipoEst">Información estadística</label>
              <select id="tipoEst" className={selectClass} value={form.tipoEstadistica} onChange={(e) => actualizar('tipoEstadistica', e.target.value)}>
                {TIPOS_ESTADISTICA.map((t) => (<option key={t.valor} value={t.valor}>{t.etiqueta}</option>))}
              </select>
            </div>
            <Input label="Período desde" type="date" value={form.periodoInicio} onChange={(e) => actualizar('periodoInicio', e.target.value)} />
            <Input label="Período hasta" type="date" value={form.periodoFin} onChange={(e) => actualizar('periodoFin', e.target.value)} />
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="muni">Municipio</label>
              <select id="muni" className={selectClass} value={form.idMunicipio} onChange={(e) => { actualizar('idMunicipio', e.target.value); actualizar('idMacrodistrito', ''); }}>
                <option value="">Todos</option>
                {territorios?.municipios.map((m) => (<option key={m.idMunicipio} value={m.idMunicipio}>{m.nombre}</option>))}
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="macro">Macrodistrito</label>
              <select id="macro" className={selectClass} value={form.idMacrodistrito} onChange={(e) => actualizar('idMacrodistrito', e.target.value)}>
                <option value="">Todos</option>
                {macrosVisibles.map((m) => (<option key={m.idMacrodistrito} value={m.idMacrodistrito}>{m.nombre}</option>))}
              </select>
            </div>
            <Input label="Magnitud mínima" type="number" min="-2" max="10" step="0.1" value={form.magnitudMin} onChange={(e) => actualizar('magnitudMin', e.target.value)} />
            <Input label="Magnitud máxima" type="number" min="-2" max="10" step="0.1" value={form.magnitudMax} onChange={(e) => actualizar('magnitudMax', e.target.value)} />
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="prof">Profundidad focal</label>
              <select id="prof" className={selectClass} value={form.clasificacionProfundidad} onChange={(e) => actualizar('clasificacionProfundidad', e.target.value)}>
                <option value="">Todas</option>
                <option value="SUPERFICIAL">Superficial (0–30 km)</option>
                <option value="INTERMEDIA">Intermedia (31–70 km)</option>
                <option value="PROFUNDA">Profunda (&gt;70 km)</option>
              </select>
            </div>
          </div>

          {esSismologo ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-4 mt-2">
              {([
                ['observaciones', 'Observaciones'],
                ['conclusionesTecnicas', 'Conclusiones técnicas'],
                ['recomendaciones', 'Recomendaciones profesionales'],
              ] as const).map(([campo, etiqueta]) => (
                <div key={campo} className="mb-4">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-sm font-semibold text-zinc-900" htmlFor={campo}>{etiqueta}</label>
                    {campo === 'conclusionesTecnicas' && (
                      <button
                        type="button"
                        disabled={!analisisPrevia}
                        title={analisisPrevia ? 'Redacta un borrador con los gráficos incluidos; usted lo revisa y edita' : 'Genere primero la vista previa'}
                        onClick={() => {
                          if (!analisisPrevia) return;
                          if (form.conclusionesTecnicas.trim() && !window.confirm('¿Reemplazar las conclusiones actuales por el borrador sugerido?')) return;
                          actualizar('conclusionesTecnicas', conclusionesSugeridas(analisisPrevia, seleccion));
                        }}
                        className="text-xs font-semibold text-orange-600 hover:text-orange-700 disabled:text-zinc-400 disabled:cursor-not-allowed focus:outline-none focus:underline"
                      >
                        Sugerir borrador
                      </button>
                    )}
                  </div>
                  <textarea id={campo} rows={4} maxLength={5000} className={textareaClass} value={form[campo]} onChange={(e) => actualizar(campo, e.target.value)} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500 mb-4">
              Las observaciones, conclusiones técnicas y recomendaciones están reservadas al rol Sismólogo.
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => { setForm(formularioInicial(esSismologo)); descartarVistaPrevia(); setError(null); }}>Limpiar</Button>
            <Button type="button" variant="outline" disabled={procesando !== null} onClick={previsualizar}>
              {procesando === 'previsualizar' ? 'Generando...' : 'Generar vista previa'}
            </Button>
            <Button type="submit" disabled={procesando !== null}>{procesando === 'guardar' ? 'Guardando...' : 'Guardar informe'}</Button>
          </div>
        </form>
      </Card>}

      {esSismologo && vistaPrevia && analisisPrevia && (
        <ConstructorInforme
          resultados={vistaPrevia}
          analisis={analisisPrevia}
          seleccion={seleccion}
          onSeleccion={setSeleccion}
          cabecera={{
            titulo: form.titulo,
            tipoInforme: esSismologo ? form.tipoInforme : 'ADMINISTRATIVO',
            periodo: `${form.periodoInicio} → ${form.periodoFin}`,
            responsable: nombreUsuario,
            filtros: filtrosComoTexto({
              municipio: territorios?.municipios.find((m) => String(m.idMunicipio) === form.idMunicipio)?.nombre,
              macrodistrito: territorios?.macrodistritos.find((m) => String(m.idMacrodistrito) === form.idMacrodistrito)?.nombre,
              magnitudMin: form.magnitudMin !== '' ? Number(form.magnitudMin) : null,
              magnitudMax: form.magnitudMax !== '' ? Number(form.magnitudMax) : null,
              clasificacionProfundidad: form.clasificacionProfundidad || null,
            }),
          }}
          textos={esSismologo ? form : {}}
          acciones={
            <Button type="button" variant="primary" className="text-xs" disabled={procesando !== null} onClick={() => guardar()}>
              {procesando === 'guardar' ? 'Guardando...' : 'Guardar informe'}
            </Button>
          }
        />
      )}

      <Card title={`Historial de informes${listado ? ` (${listado.paginacion.total})` : ''}`}>
        {cargandoLista && !listado ? (
          <div className="py-12 text-center text-sm text-zinc-500">Cargando historial...</div>
        ) : listado && listado.datos.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    <th className="p-3">Informe</th>
                    <th className="p-3">Tipo</th>
                    <th className="p-3">Período</th>
                    <th className="p-3">Responsable</th>
                    <th className="p-3">Generado</th>
                    <th className="p-3">{esSismologo ? 'Exportar' : 'Documentos'}</th>
                    <th className="p-3 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {listado.datos.map((i) => (
                    <tr key={i.idInforme} className="hover:bg-zinc-50">
                      <td className="p-3 min-w-[200px]">
                        <div className="font-semibold text-zinc-900">{i.titulo}</div>
                        <div className="text-xs text-zinc-500">#{i.idInforme} · {i.tipoEstadistica}</div>
                      </td>
                      <td className="p-3"><Badge variant={i.tipoInforme === 'TECNICO' ? 'info' : 'warning'}>{i.tipoInforme === 'TECNICO' ? 'Técnico' : 'Administrativo'}</Badge></td>
                      <td className="p-3 text-xs text-zinc-600 whitespace-nowrap">{i.periodoInicio} → {i.periodoFin}</td>
                      <td className="p-3 text-zinc-600">{i.responsable}</td>
                      <td className="p-3 text-xs text-zinc-600 whitespace-nowrap">{i.fechaGeneracion}</td>
                      <td className="p-3">
                        <div className="flex gap-1.5">
                          {esSismologo ? FORMATOS.map((f) => (
                            <Button key={f.codigo} variant="outline" className="text-xs min-h-[32px] px-2 py-1" disabled={descargando !== null} onClick={() => exportar(i.idInforme, f)}>
                              {descargando === `exp-${i.idInforme}-${f.codigo}` ? '...' : f.codigo}
                            </Button>
                          )) : (i.formatos ?? []).map((formato) => {
                            const f = FORMATOS.find((x) => x.codigo === formato);
                            return f ? <span key={f.codigo} className="text-xs text-zinc-600 mr-2">{f.codigo}</span> : null;
                          })}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <Button variant="outline" className="text-xs min-h-[36px] px-3 py-1" onClick={() => abrirDetalle(i.idInforme)}>Ver</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {listado.paginacion.totalPaginas > 1 && (
              <div className="flex items-center justify-between mt-5 pt-4 border-t border-zinc-200">
                <Button variant="outline" disabled={pagina <= 1} onClick={() => setPagina((v) => v - 1)}>← Anterior</Button>
                <span className="text-sm text-zinc-600">Página {listado.paginacion.pagina} de {listado.paginacion.totalPaginas}</span>
                <Button variant="outline" disabled={pagina >= listado.paginacion.totalPaginas} onClick={() => setPagina((v) => v + 1)}>Siguiente →</Button>
              </div>
            )}
          </>
        ) : (
          <div className="py-12 text-center">
            <p className="font-semibold text-zinc-700">Aún no hay informes generados</p>
            <p className="text-sm text-zinc-500 mt-1">{esSismologo ? 'Complete el formulario de arriba para crear el primero.' : 'Todavía no hay informes disponibles para consultar.'}</p>
          </div>
        )}
      </Card>

      {detalle && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">Informe #{detalle.idInforme}: {detalle.titulo}</h2>
            <Button variant="outline" className="text-xs" onClick={() => setDetalle(null)}>Cerrar</Button>
          </div>

          <Card title="Parámetros y responsable">
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 text-sm">
              {([
                ['Tipo', detalle.tipoInforme === 'TECNICO' ? 'Técnico' : 'Administrativo'],
                ['Información', detalle.tipoEstadistica],
                ['Período', `${detalle.periodoInicio} → ${detalle.periodoFin}`],
                ['Municipio', detalle.municipio ?? 'Todos'],
                ['Macrodistrito', detalle.macrodistrito ?? 'Todos'],
                ['Magnitud', detalle.magnitudMin !== null || detalle.magnitudMax !== null ? `${fmt(detalle.magnitudMin)} – ${fmt(detalle.magnitudMax)}` : 'Sin restricción'],
                ['Profundidad', detalle.clasificacionProfundidad ?? 'Todas'],
                ['Responsable', detalle.responsable],
                ['Generado', detalle.fechaGeneracion],
              ] as const).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{k}</dt>
                  <dd className="text-zinc-900">{v}</dd>
                </div>
              ))}
            </dl>
            {([
              ['Observaciones', detalle.observaciones],
              ['Conclusiones técnicas', detalle.conclusionesTecnicas],
              ['Recomendaciones', detalle.recomendaciones],
            ] as const).map(([k, v]) =>
              v ? (
                <div key={k} className="mt-4">
                  <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{k}</p>
                  <p className="text-sm text-zinc-800 whitespace-pre-wrap">{v}</p>
                </div>
              ) : null,
            )}
          </Card>

          <ConstructorInforme
            resultados={detalle.resultados}
            analisis={detalle.analisis}
            seleccion={seleccion}
            onSeleccion={setSeleccion}
            cabecera={{
              titulo: detalle.titulo,
              tipoInforme: detalle.tipoInforme,
              periodo: `${detalle.periodoInicio} → ${detalle.periodoFin}`,
              responsable: detalle.responsable,
              filtros: filtrosComoTexto(detalle),
            }}
            textos={detalle}
            soloLectura={!esSismologo}
          />

          <Card title="Documentos generados">
            {esSismologo && <p className="text-sm text-zinc-600 mb-3">
              El documento incluirá los <span className="font-semibold text-zinc-900">{seccionesDisponibles(detalle.resultados).filter((id) => seleccion.includes(id)).length} de {seccionesDisponibles(detalle.resultados).length}</span> gráficos
              marcados arriba (en PDF, CSV y XLSX).
            </p>}
            {esSismologo && <div className="flex flex-wrap gap-2 mb-4">
              {FORMATOS.map((f) => (
                <Button key={f.codigo} variant="primary" className="text-xs" disabled={descargando !== null} onClick={() => exportar(detalle.idInforme, f, seccionesDisponibles(detalle.resultados).filter((id) => seleccion.includes(id)))}>
                  {descargando === `exp-${detalle.idInforme}-${f.codigo}` ? 'Generando...' : `Generar y descargar ${f.codigo}`}
                </Button>
              ))}
            </div>}
            {detalle.documentos.length === 0 ? (
              <p className="text-sm text-zinc-500">Este informe aún no tiene documentos exportados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <th className="p-3">Formato</th><th className="p-3">Archivo</th><th className="p-3">Tamaño</th><th className="p-3">Generado</th><th className="p-3">Por</th><th className="p-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {detalle.documentos.map((d) => (
                      <tr key={d.idDocumento} className="hover:bg-zinc-50">
                        <td className="p-3"><Badge variant="info">{d.formato}</Badge></td>
                        <td className="p-3 text-zinc-700">{d.nombreArchivo}</td>
                        <td className="p-3 text-zinc-600 whitespace-nowrap">{fmtBytes(d.tamanoBytes)}</td>
                        <td className="p-3 text-xs text-zinc-600 whitespace-nowrap">{d.fechaGeneracion}</td>
                        <td className="p-3 text-zinc-600">{d.generadoPor}</td>
                        <td className="p-3 text-right">
                          <Button variant="outline" className="text-xs min-h-[32px] px-3 py-1" disabled={descargando !== null} onClick={() => redescargar(d.idDocumento, d.nombreArchivo)}>
                            {descargando === `doc-${d.idDocumento}` ? '...' : 'Descargar'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <p className="text-xs text-zinc-500 border-t border-zinc-200 pt-4">
        Análisis exclusivamente estadístico e histórico sobre eventos oficiales en estado “Publicado”. No constituye una predicción de futuros terremotos.
      </p>
    </div>
  );
}
