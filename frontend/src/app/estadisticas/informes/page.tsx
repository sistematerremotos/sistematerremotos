
'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from '../../../components/auth/ProtectedRoute';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { VistaResultados } from '../../../components/estadisticas/Secciones';
import { ConstructorInforme, GRAFICA_PREDETERMINADA } from '../../../components/estadisticas/ConstructorInforme';
import type { TipoGrafica } from '../../../components/estadisticas/ConstructorInforme';
import { apiFetch, getStoredUser } from '../../../lib/api';
import {
  Analisis,
  InformeDetalle,
  ListadoInformes,
  Resultados,
  Territorios,
  descargarArchivo,
  fmt,
  fmtBytes,
  SeccionId,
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

const alertaError =
  'p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm';

const alertaOk =
  'p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm';

interface FormInforme {
  titulo: string;
  tipoInforme: 'TECNICO' | 'ADMINISTRATIVO' | 'PERIODICO' | 'COMPARATIVO' | 'ESPECIAL' | 'EVALUACION';
  tipoEstadistica: string;
  periodoInicio: string;
  periodoFin: string;
  idMunicipio: string;
  idMacrodistrito: string;
  magnitudMin: string;
  magnitudMax: string;
  clasificacionProfundidad: string;
  agrupacion: 'dia' | 'mes' | 'anio';
  observaciones: string;
  conclusionesTecnicas: string;
  recomendaciones: string;
}

const formularioInicial = (esSismologo: boolean): FormInforme => ({
  titulo: '',
  tipoInforme: esSismologo ? 'PERIODICO' : 'ADMINISTRATIVO',
  tipoEstadistica: 'GENERAL',
  periodoInicio: '',
  periodoFin: '',
  idMunicipio: '',
  idMacrodistrito: '',
  magnitudMin: '',
  magnitudMax: '',
  clasificacionProfundidad: '',
  agrupacion: 'mes',
  observaciones: '',
  conclusionesTecnicas: '',
  recomendaciones: '',
});

function etiquetaTipoInforme(tipo: FormInforme['tipoInforme'] | string): string {
  const etiquetas: Record<string, string> = {
    TECNICO: 'Técnico', ADMINISTRATIVO: 'Administrativo', PERIODICO: 'Periódico',
    COMPARATIVO: 'Comparativo', ESPECIAL: 'Especial', EVALUACION: 'Evaluación',
  };
  return etiquetas[tipo] ?? tipo;
}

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

  if (f.clasificacionProfundidad) {
    p.clasificacionProfundidad = f.clasificacionProfundidad;
  }
  p.agrupacion = f.agrupacion;

  if (esSismologo) {
    if (f.observaciones.trim()) p.observaciones = f.observaciones.trim();
    if (f.conclusionesTecnicas.trim()) {
      p.conclusionesTecnicas = f.conclusionesTecnicas.trim();
    }
    if (f.recomendaciones.trim()) {
      p.recomendaciones = f.recomendaciones.trim();
    }
  }

  return p;
}

export default function InformesPage() {
  return (
    <ProtectedRoute requiredRoles={['Sismólogo', 'Administrador']}>
      <ContenidoInformes />
    </ProtectedRoute>
  );
}

function ContenidoInformes() {
  const [esSismologo] = useState<boolean>(
    () => !!getStoredUser()?.roles?.includes('Sismólogo'),
  );

  const [form, setForm] = useState<FormInforme>(() =>
    formularioInicial(esSismologo),
  );

  const [territorios, setTerritorios] = useState<Territorios | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<Resultados | null>(null);
  const [analisisPrevia, setAnalisisPrevia] = useState<Analisis | null>(null);
  const [seccionesSeleccionadas, setSeccionesSeleccionadas] = useState<SeccionId[]>([]);
  const [conclusionesPorSeccion, setConclusionesPorSeccion] = useState<Partial<Record<SeccionId, string>>>({});
  const [graficasPorSeccion, setGraficasPorSeccion] = useState<Partial<Record<SeccionId, TipoGrafica>>>(GRAFICA_PREDETERMINADA);
  const [configuracionExportacion, setConfiguracionExportacion] = useState<{ idInforme: number; secciones?: SeccionId[]; conclusiones: Partial<Record<SeccionId, string>>; graficas: Partial<Record<SeccionId, TipoGrafica>>; agrupacion: FormInforme['agrupacion'] } | null>(null);
  const [preguntaDescarga, setPreguntaDescarga] = useState<{ idInforme: number; mostrarFormatos: boolean } | null>(null);
  const [procesando, setProcesando] = useState<
    'previsualizar' | 'guardar' | null
  >(null);

  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [listado, setListado] = useState<ListadoInformes | null>(null);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);
  const [cargandoLista, setCargandoLista] = useState(true);

  const [detalle, setDetalle] = useState<InformeDetalle | null>(null);
  const [descargando, setDescargando] = useState<string | null>(null);

  
 useEffect(() => {
  const params = new URLSearchParams(window.location.search);

  const periodoInicio = params.get('periodoInicio') ?? '';
  const periodoFin = params.get('periodoFin') ?? '';
  const idMacrodistrito = params.get('idMacrodistrito') ?? '';
  const magnitudMin = params.get('magnitudMin') ?? '';
  const magnitudMax = params.get('magnitudMax') ?? '';
  const clasificacionProfundidad =
    params.get('clasificacionProfundidad') ?? '';
  const agrupacion = (params.get('agrupacion') ?? 'mes') as 'dia' | 'mes' | 'anio';

  // Si no llegaron filtros, no modificar el formulario.
  if (!params.toString()) return;

  setForm((actual) => ({
    ...actual,
    periodoInicio,
    periodoFin,
    idMacrodistrito,
    magnitudMin,
    magnitudMax,
    clasificacionProfundidad,
    agrupacion: ['dia', 'mes', 'anio'].includes(agrupacion) ? agrupacion : 'mes',
  }));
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

  const actualizar = <K extends keyof FormInforme>(
    campo: K,
    valor: FormInforme[K],
  ) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
    setVistaPrevia(null);
    setAnalisisPrevia(null);
  };

  const macrosVisibles = (territorios?.macrodistritos ?? []).filter(
    (m) =>
      !form.idMunicipio || String(m.idMunicipio) === form.idMunicipio,
  );

  const validar = (): string | null => {
    if (!form.titulo.trim()) {
      return 'El título del informe es obligatorio';
    }

    if (!form.periodoInicio || !form.periodoFin) {
      return 'Indique el período de análisis (inicio y fin)';
    }

    if (form.periodoFin < form.periodoInicio) {
      return 'El fin del período no puede ser anterior al inicio';
    }

    if (
      form.magnitudMin !== '' &&
      form.magnitudMax !== '' &&
      Number(form.magnitudMax) < Number(form.magnitudMin)
    ) {
      return 'La magnitud máxima no puede ser menor que la mínima';
    }

    return null;
  };

  const previsualizar = async () => {
    setError(null);
    setExito(null);

    const problema = validar();

    if (problema) {
      setError(problema);
      return;
    }

    setProcesando('previsualizar');

    try {
      const r = await apiFetch<{ resultados: Resultados; analisis: Analisis }>(
        '/informes/previsualizar',
        {
          method: 'POST',
          body: JSON.stringify(aPayload(form, esSismologo)),
        },
      );

      setVistaPrevia(r.resultados);
      setAnalisisPrevia(r.analisis);
      setSeccionesSeleccionadas(seccionesDisponibles(r.resultados));
      setConclusionesPorSeccion({});
      setGraficasPorSeccion({ ...GRAFICA_PREDETERMINADA });
      setConfiguracionExportacion(null);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'No se pudo calcular la previsualización',
      );
    } finally {
      setProcesando(null);
    }
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();

    setError(null);
    setExito(null);

    const problema = validar();

    if (problema) {
      setError(problema);
      return;
    }

    setProcesando('guardar');

    try {
      const creado = await apiFetch<InformeDetalle>('/informes', {
        method: 'POST',
        body: JSON.stringify(aPayload(form, esSismologo)),
      });

      setExito(`El informe «${creado.titulo}» se guardó correctamente.`);
      setDetalle(creado);
      setConfiguracionExportacion({
        idInforme: creado.idInforme,
        secciones: vistaPrevia ? [...seccionesSeleccionadas] : undefined,
        conclusiones: { ...conclusionesPorSeccion },
        graficas: { ...graficasPorSeccion },
        agrupacion: form.agrupacion,
      });
      setPreguntaDescarga({ idInforme: creado.idInforme, mostrarFormatos: false });
      // Preparar el formulario para un nuevo informe sin perder la configuración
      // que acaba de guardarse para la descarga opcional.
      setForm(formularioInicial(esSismologo));
      setVistaPrevia(null);
      setAnalisisPrevia(null);
      setSeccionesSeleccionadas([]);
      setConclusionesPorSeccion({});
      setGraficasPorSeccion({ ...GRAFICA_PREDETERMINADA });
      setPagina(1);
      setRecarga((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el informe',
      );
    } finally {
      setProcesando(null);
    }
  };

  const abrirDetalle = useCallback(async (id: number) => {
    setError(null);

    try {
      setDetalle(await apiFetch<InformeDetalle>(`/informes/${id}`));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'No se pudo cargar el informe',
      );
    }
  }, []);

  const exportar = async (
    id: number,
    formato: (typeof FORMATOS)[number],
  ) => {
    const clave = `exp-${id}-${formato.codigo}`;

    setDescargando(clave);
    setError(null);

    try {
      const opciones = configuracionExportacion?.idInforme === id
        ? {
            secciones: configuracionExportacion.secciones,
            conclusionesPorSeccion: configuracionExportacion.conclusiones,
            graficasPorSeccion: configuracionExportacion.graficas,
            agrupacion: configuracionExportacion.agrupacion,
          }
        : undefined;
      await descargarArchivo(
        `/informes/${id}/exportar?formato=${formato.codigo}`,
        'POST',
        `informe_${id}.${formato.ext}`,
        opciones,
      );

      setRecarga((n) => n + 1);
      if (preguntaDescarga?.idInforme === id) setPreguntaDescarga(null);

      if (detalle?.idInforme === id) {
        await abrirDetalle(id);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'No se pudo exportar el informe',
      );
    } finally {
      setDescargando(null);
    }
  };

  const redescargar = async (idDocumento: number, nombre: string) => {
    const clave = `doc-${idDocumento}`;

    setDescargando(clave);
    setError(null);

    try {
      await descargarArchivo(
        `/informes/documentos/${idDocumento}/descargar`,
        'GET',
        nombre,
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'No se pudo descargar el documento',
      );
    } finally {
      setDescargando(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <p className="text-xs text-zinc-500 mb-1">
            Reportes y estadísticas ·{' '}
            {esSismologo ? 'Sismólogo' : 'Administrador'}
          </p>

          <h1 className="text-2xl font-bold text-zinc-900">
            Informes estadísticos
          </h1>

          <p className="text-sm text-zinc-500">
            {esSismologo
              ? 'Defina los parámetros, previsualice los resultados y genere informes en PDF, CSV o XLSX.'
              : 'Consulte el historial, revise el contenido y descargue los documentos que ya fueron generados.'}
          </p>
        </div>

        <Link href="/estadisticas">
          <Button variant="outline" className="text-xs">
            ← Ver dashboard público
          </Button>
        </Link>
      </div>

      {error && <div className={alertaError}>{error}</div>}
      {exito && <div className={alertaOk}>{exito}</div>}

      {esSismologo && (
        <>
          <Card title="Nuevo informe">
            <form onSubmit={guardar}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4">
                <div className="sm:col-span-2">
                  <Input
                    label="Título del informe"
                    maxLength={200}
                    placeholder="Ej.: Actividad sísmica de La Paz, gestión 2026"
                    value={form.titulo}
                    onChange={(e) => actualizar('titulo', e.target.value)}
                  />
                </div>

                <div className="mb-4">
                  <label
                    className="block text-sm font-semibold mb-1.5 text-zinc-900"
                    htmlFor="tipoInforme"
                  >
                    Tipo de informe
                  </label>

                  <select
                    id="tipoInforme"
                    className={selectClass}
                    value={form.tipoInforme}
                    onChange={(e) =>
                      actualizar(
                        'tipoInforme',
                        e.target.value as FormInforme['tipoInforme'],
                      )
                    }
                  >
                    <option value="PERIODICO">Informe periódico</option>
                    <option value="COMPARATIVO">Informe comparativo</option>
                    <option value="ESPECIAL">Informe especial</option>
                    <option value="EVALUACION">Informe de evaluación</option>
                  </select>
                </div>

                <div className="mb-4">
                  <label
                    className="block text-sm font-semibold mb-1.5 text-zinc-900"
                    htmlFor="tipoEst"
                  >
                    Información estadística
                  </label>

                  <select
                    id="tipoEst"
                    className={selectClass}
                    value={form.tipoEstadistica}
                    onChange={(e) =>
                      actualizar('tipoEstadistica', e.target.value)
                    }
                  >
                    {TIPOS_ESTADISTICA.map((t) => (
                      <option key={t.valor} value={t.valor}>
                        {t.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Período desde"
                  type="date"
                  value={form.periodoInicio}
                  onChange={(e) =>
                    actualizar('periodoInicio', e.target.value)
                  }
                />

                <Input
                  label="Período hasta"
                  type="date"
                  value={form.periodoFin}
                  onChange={(e) =>
                    actualizar('periodoFin', e.target.value)
                  }
                />

                <div className="mb-4">
                  <label
                    className="block text-sm font-semibold mb-1.5 text-zinc-900"
                    htmlFor="muni"
                  >
                    Municipio
                  </label>

                  <select
                    id="muni"
                    className={selectClass}
                    value={form.idMunicipio}
                    onChange={(e) => {
                      setForm((actual) => ({
                        ...actual,
                        idMunicipio: e.target.value,
                        idMacrodistrito: '',
                      }));
                      setVistaPrevia(null);
                    }}
                  >
                    <option value="">Todos</option>
                    {territorios?.municipios.map((m) => (
                      <option key={m.idMunicipio} value={m.idMunicipio}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-4">
                  <label
                    className="block text-sm font-semibold mb-1.5 text-zinc-900"
                    htmlFor="macro"
                  >
                    Macrodistrito
                  </label>

                  <select
                    id="macro"
                    className={selectClass}
                    value={form.idMacrodistrito}
                    onChange={(e) =>
                      actualizar('idMacrodistrito', e.target.value)
                    }
                  >
                    <option value="">Todos</option>
                    {macrosVisibles.map((m) => (
                      <option
                        key={m.idMacrodistrito}
                        value={m.idMacrodistrito}
                      >
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Magnitud mínima"
                  type="number"
                  min="-2"
                  max="10"
                  step="0.1"
                  value={form.magnitudMin}
                  onChange={(e) =>
                    actualizar('magnitudMin', e.target.value)
                  }
                />

                <Input
                  label="Magnitud máxima"
                  type="number"
                  min="-2"
                  max="10"
                  step="0.1"
                  value={form.magnitudMax}
                  onChange={(e) =>
                    actualizar('magnitudMax', e.target.value)
                  }
                />

                <div className="mb-4">
                  <label
                    className="block text-sm font-semibold mb-1.5 text-zinc-900"
                    htmlFor="prof"
                  >
                    Profundidad focal
                  </label>

                  <select
                    id="prof"
                    className={selectClass}
                    value={form.clasificacionProfundidad}
                    onChange={(e) =>
                      actualizar('clasificacionProfundidad', e.target.value)
                    }
                  >
                    <option value="">Todas</option>
                    <option value="SUPERFICIAL">
                      Superficial (0–30 km)
                    </option>
                    <option value="INTERMEDIA">
                      Intermedia (31–70 km)
                    </option>
                    <option value="PROFUNDA">Profunda (&gt;70 km)</option>
                  </select>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-semibold mb-1.5 text-zinc-900" htmlFor="agrupacion">Agrupar frecuencia por</label>
                  <select id="agrupacion" className={selectClass} value={form.agrupacion} onChange={(e) => actualizar('agrupacion', e.target.value as FormInforme['agrupacion'])}>
                    <option value="dia">Día</option><option value="mes">Mes</option><option value="anio">Año</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-4 mt-2">
                {(
                  [
                    ['observaciones', 'Observaciones'],
                    ['conclusionesTecnicas', 'Conclusiones técnicas'],
                    ['recomendaciones', 'Recomendaciones profesionales'],
                  ] as const
                ).map(([campo, etiqueta]) => (
                  <div key={campo} className="mb-4">
                    <label
                      className="block text-sm font-semibold mb-1.5 text-zinc-900"
                      htmlFor={campo}
                    >
                      {etiqueta}
                    </label>

                    <textarea
                      id={campo}
                      rows={4}
                      maxLength={5000}
                      className={textareaClass}
                      value={form[campo]}
                      onChange={(e) => actualizar(campo, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setForm(formularioInicial(esSismologo));
                    setVistaPrevia(null);
                    setAnalisisPrevia(null);
                    setSeccionesSeleccionadas([]);
                    setConclusionesPorSeccion({});
                    setGraficasPorSeccion({ ...GRAFICA_PREDETERMINADA });
                    setConfiguracionExportacion(null);
                    setPreguntaDescarga(null);
                    setError(null);
                  }}
                >
                  Limpiar
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={procesando !== null}
                  onClick={previsualizar}
                >
                  {procesando === 'previsualizar'
                    ? 'Calculando...'
                    : 'Previsualizar resultados'}
                </Button>

                <Button type="submit" disabled={procesando !== null}>
                  {procesando === 'guardar'
                    ? 'Guardando...'
                    : 'Guardar informe'}
                </Button>
              </div>
            </form>
          </Card>

          {vistaPrevia && analisisPrevia && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-zinc-900">
                Previsualización y personalización del informe
              </h2>
              <ConstructorInforme
                resultados={vistaPrevia}
                analisis={analisisPrevia}
                seleccion={seccionesSeleccionadas}
                onSeleccion={setSeccionesSeleccionadas}
                conclusionesPorSeccion={conclusionesPorSeccion}
                onConclusionesPorSeccion={(id, texto) => setConclusionesPorSeccion((actual) => ({ ...actual, [id]: texto }))}
                graficasPorSeccion={graficasPorSeccion}
                onGraficaPorSeccion={(id, tipo) => setGraficasPorSeccion((actual) => ({ ...actual, [id]: tipo }))}
                cabecera={{
                  titulo: form.titulo,
                  tipoInforme: form.tipoInforme,
                  periodo: `${form.periodoInicio} a ${form.periodoFin}`,
                  filtros: [
                    form.idMunicipio ? `Municipio: ${territorios?.municipios.find((m) => String(m.idMunicipio) === form.idMunicipio)?.nombre ?? form.idMunicipio}` : 'Todos los municipios',
                    form.idMacrodistrito ? `Macrodistrito: ${territorios?.macrodistritos.find((m) => String(m.idMacrodistrito) === form.idMacrodistrito)?.nombre ?? form.idMacrodistrito}` : '',
                  ].filter(Boolean),
                }}
                textos={{ observaciones: form.observaciones, conclusionesTecnicas: form.conclusionesTecnicas, recomendaciones: form.recomendaciones }}
              />
            </div>
          )}
        </>
      )}

      {preguntaDescarga && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="descarga-titulo">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h2 id="descarga-titulo" className="text-lg font-bold text-zinc-900">Informe guardado correctamente</h2>
            <p className="text-sm text-zinc-600">El informe se guardó. ¿Deseas descargarlo ahora?</p>
            {!preguntaDescarga.mostrarFormatos ? (
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setPreguntaDescarga(null)}>No, continuar</Button>
                <Button type="button" onClick={() => setPreguntaDescarga((v) => v ? { ...v, mostrarFormatos: true } : v)}>Sí, descargar</Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-zinc-700">Selecciona el formato:</p>
                <div className="flex flex-wrap justify-end gap-2">
                  {FORMATOS.map((f) => <Button key={f.codigo} type="button" disabled={descargando !== null} onClick={() => exportar(preguntaDescarga.idInforme, f)}>{descargando === `exp-${preguntaDescarga.idInforme}-${f.codigo}` ? 'Generando...' : f.codigo}</Button>)}
                  <Button type="button" variant="outline" onClick={() => setPreguntaDescarga(null)}>Ahora no</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!esSismologo && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Acceso de consulta: puede revisar los informes generados por los
          sismólogos y descargar documentos existentes. No puede crear
          informes ni generar nuevas exportaciones.
        </div>
      )}

      <Card
        title={`Historial de informes${listado ? ` (${listado.paginacion.total})` : ''}`}
      >
        {cargandoLista && !listado ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            Cargando historial...
          </div>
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
                    <th className="p-3">
                      {esSismologo ? 'Exportar' : 'Archivos'}
                    </th>
                    <th className="p-3 text-right">Detalle</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-zinc-200">
                  {listado.datos.map((i) => (
                    <tr key={i.idInforme} className="hover:bg-zinc-50">
                      <td className="p-3 min-w-[200px]">
                        <div className="font-semibold text-zinc-900">
                          {i.titulo}
                        </div>
                        <div className="text-xs text-zinc-500">
                          #{i.idInforme} · {i.tipoEstadistica}
                        </div>
                      </td>

                      <td className="p-3">
                        <Badge
                          variant={i.tipoInforme === 'ADMINISTRATIVO' ? 'warning' : 'info'}
                        >
                          {etiquetaTipoInforme(i.tipoInforme)}
                        </Badge>
                      </td>

                      <td className="p-3 text-xs text-zinc-600 whitespace-nowrap">
                        {i.periodoInicio} → {i.periodoFin}
                      </td>

                      <td className="p-3 text-zinc-600">{i.responsable}</td>

                      <td className="p-3 text-xs text-zinc-600 whitespace-nowrap">
                        {i.fechaGeneracion}
                      </td>

                      <td className="p-3">
                        {esSismologo ? (
                          <div className="flex gap-1.5">
                            {FORMATOS.map((f) => (
                              <Button
                                key={f.codigo}
                                variant="outline"
                                className="text-xs min-h-[32px] px-2 py-1"
                                disabled={descargando !== null}
                                onClick={() => exportar(i.idInforme, f)}
                              >
                                {descargando ===
                                `exp-${i.idInforme}-${f.codigo}`
                                  ? '...'
                                  : f.codigo}
                              </Button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">
                            Consultar documentos
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-right">
                        <Button
                          variant="outline"
                          className="text-xs min-h-[36px] px-3 py-1"
                          onClick={() => abrirDetalle(i.idInforme)}
                        >
                          Ver
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {listado.paginacion.totalPaginas > 1 && (
              <div className="flex items-center justify-between mt-5 pt-4 border-t border-zinc-200">
                <Button
                  variant="outline"
                  disabled={pagina <= 1}
                  onClick={() => setPagina((v) => v - 1)}
                >
                  ← Anterior
                </Button>

                <span className="text-sm text-zinc-600">
                  Página {listado.paginacion.pagina} de{' '}
                  {listado.paginacion.totalPaginas}
                </span>

                <Button
                  variant="outline"
                  disabled={pagina >= listado.paginacion.totalPaginas}
                  onClick={() => setPagina((v) => v + 1)}
                >
                  Siguiente →
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="py-12 text-center">
            <p className="font-semibold text-zinc-700">
              Aún no hay informes generados
            </p>

            <p className="text-sm text-zinc-500 mt-1">
              {esSismologo
                ? 'Utilice el formulario para crear el primer informe.'
                : 'Cuando los sismólogos generen informes, aparecerán aquí para su consulta.'}
            </p>
          </div>
        )}
      </Card>

      {detalle && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">
              Informe #{detalle.idInforme}: {detalle.titulo}
            </h2>

            <Button
              variant="outline"
              className="text-xs"
              onClick={() => setDetalle(null)}
            >
              Cerrar
            </Button>
          </div>

          <Card title="Parámetros y responsable">
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 text-sm">
              {(
                [
                  [
                    'Tipo',
                    etiquetaTipoInforme(detalle.tipoInforme),
                  ],
                  ['Información', detalle.tipoEstadistica],
                  [
                    'Período',
                    `${detalle.periodoInicio} → ${detalle.periodoFin}`,
                  ],
                  ['Municipio', detalle.municipio ?? 'Todos'],
                  ['Macrodistrito', detalle.macrodistrito ?? 'Todos'],
                  [
                    'Magnitud',
                    detalle.magnitudMin !== null ||
                    detalle.magnitudMax !== null
                      ? `${fmt(detalle.magnitudMin)} – ${fmt(detalle.magnitudMax)}`
                      : 'Sin restricción',
                  ],
                  [
                    'Profundidad',
                    detalle.clasificacionProfundidad ?? 'Todas',
                  ],
                  ['Responsable', detalle.responsable],
                  ['Generado', detalle.fechaGeneracion],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    {k}
                  </dt>
                  <dd className="text-zinc-900">{v}</dd>
                </div>
              ))}
            </dl>

            {(
              [
                ['Observaciones', detalle.observaciones],
                ['Conclusiones técnicas', detalle.conclusionesTecnicas],
                ['Recomendaciones', detalle.recomendaciones],
              ] as const
            ).map(([k, v]) =>
              v ? (
                <div key={k} className="mt-4">
                  <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    {k}
                  </p>
                  <p className="text-sm text-zinc-800 whitespace-pre-wrap">
                    {v}
                  </p>
                </div>
              ) : null,
            )}
          </Card>

          <Card title="Documentos generados">
            {esSismologo && (
              <div className="flex flex-wrap gap-2 mb-4">
                {FORMATOS.map((f) => (
                  <Button
                    key={f.codigo}
                    variant="primary"
                    className="text-xs"
                    disabled={descargando !== null}
                    onClick={() => exportar(detalle.idInforme, f)}
                  >
                    {descargando === `exp-${detalle.idInforme}-${f.codigo}`
                      ? 'Generando...'
                      : `Generar y descargar ${f.codigo}`}
                  </Button>
                ))}
              </div>
            )}

            {detalle.documentos.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Este informe aún no tiene documentos exportados.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      <th className="p-3">Formato</th>
                      <th className="p-3">Archivo</th>
                      <th className="p-3">Tamaño</th>
                      <th className="p-3">Generado</th>
                      <th className="p-3">Por</th>
                      <th className="p-3 text-right">Acción</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-zinc-200">
                    {detalle.documentos.map((d) => (
                      <tr key={d.idDocumento} className="hover:bg-zinc-50">
                        <td className="p-3">
                          <Badge variant="info">{d.formato}</Badge>
                        </td>

                        <td className="p-3 text-zinc-700">
                          {d.nombreArchivo}
                        </td>

                        <td className="p-3 text-zinc-600 whitespace-nowrap">
                          {fmtBytes(d.tamanoBytes)}
                        </td>

                        <td className="p-3 text-xs text-zinc-600 whitespace-nowrap">
                          {d.fechaGeneracion}
                        </td>

                        <td className="p-3 text-zinc-600">
                          {d.generadoPor}
                        </td>

                        <td className="p-3 text-right">
                          <Button
                            variant="outline"
                            className="text-xs min-h-[32px] px-3 py-1"
                            disabled={descargando !== null}
                            onClick={() =>
                              redescargar(d.idDocumento, d.nombreArchivo)
                            }
                          >
                            {descargando === `doc-${d.idDocumento}`
                              ? '...'
                              : 'Descargar'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <VistaResultados resultados={detalle.resultados} />
        </div>
      )}

      <p className="text-xs text-zinc-500 border-t border-zinc-200 pt-4">
        Análisis exclusivamente estadístico e histórico sobre eventos oficiales
        en estado “Publicado”. No constituye una predicción de futuros
        terremotos.
      </p>
    </div>
  );
}
