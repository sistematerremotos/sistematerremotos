'use client';

import { FormEvent, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { apiFetch, getStoredUser } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import type { PuntoEvacuacion } from '../../components/mapa/EvacuationMap';

const EvacuationMap = dynamic(() => import('../../components/mapa/EvacuationMap'), { ssr: false, loading: () => <div className="h-[425px] animate-pulse rounded-lg bg-zinc-100" /> });

type Alerta = { idAlerta: number; titulo: string | null; mensaje: string; coberturaGlobal: boolean; fechaEmision: string; idNivelAlerta: number; nivel: string; color: string | null; estado: string; idSismo: number | null; magnitud: number | null; macrodistritos: string[] };
type Punto = PuntoEvacuacion;
type Macro = { idMacrodistrito: number; nombre: string };
type Nivel = { idNivelAlerta: number; nombre: string; color: string | null };

export default function AlertasPage() {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [puntos, setPuntos] = useState<Punto[]>([]);
  const [macros, setMacros] = useState<Macro[]>([]);
  const [niveles, setNiveles] = useState<Nivel[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ titulo: '', mensaje: '', idNivelAlerta: '', coberturaGlobal: false, macrodistritos: [] as number[] });
  const [filtroMacro, setFiltroMacro] = useState('');
  const [incluirCerradas, setIncluirCerradas] = useState(false);
  const esSismologo = getStoredUser()?.roles?.includes('Sismólogo') ?? false;

  async function cargar() {
    setCargando(true); setError('');
    try {
      const [a, p, m, n] = await Promise.all([
        apiFetch<Alerta[]>(`/prevencion/alertas${incluirCerradas ? '?incluirCerradas=true' : ''}`),
        apiFetch<Punto[]>('/prevencion/puntos-evacuacion'),
        apiFetch<Macro[]>('/prevencion/macrodistritos'),
        apiFetch<Nivel[]>('/prevencion/niveles-alerta'),
      ]);
      setAlertas(a); setPuntos(p); setMacros(m); setNiveles(n);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar la información de emergencia'); }
    finally { setCargando(false); }
  }

  useEffect(() => { void cargar(); }, [incluirCerradas]);

  async function crearAlerta(e: FormEvent) {
    e.preventDefault(); setError(''); setMensaje('');
    try {
      const resultado = await apiFetch<{ idAlerta: number; notificacionesCreadas: number }>('/prevencion/alertas', {
        method: 'POST',
        body: JSON.stringify({ titulo: form.titulo, mensaje: form.mensaje, idNivelAlerta: Number(form.idNivelAlerta), coberturaGlobal: form.coberturaGlobal, macrodistritos: form.coberturaGlobal ? [] : form.macrodistritos }),
      });
      setMensaje(`Alerta #${resultado.idAlerta} publicada; ${resultado.notificacionesCreadas} notificaciones generadas.`);
      setForm({ titulo: '', mensaje: '', idNivelAlerta: '', coberturaGlobal: false, macrodistritos: [] });
      await cargar();
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo publicar la alerta'); }
  }

  async function cerrarAlerta(id: number) {
    if (!window.confirm('¿Cerrar esta alerta? Permanecerá disponible en el historial.')) return;
    setError(''); setMensaje('');
    try {
      await apiFetch(`/prevencion/alertas/${id}/cerrar`, { method: 'PATCH' });
      setMensaje(`Alerta #${id} cerrada correctamente.`);
      await cargar();
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cerrar la alerta'); }
  }

  const alternarMacro = (id: number) => setForm((actual) => ({ ...actual, macrodistritos: actual.macrodistritos.includes(id) ? actual.macrodistritos.filter((x) => x !== id) : [...actual.macrodistritos, id] }));
  const puntosVisibles = filtroMacro ? puntos.filter((p) => p.macrodistrito === filtroMacro) : puntos;

  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><h1 className="text-2xl font-bold">Alertas y puntos de evacuación</h1><p className="text-sm text-zinc-600">Información vigente emitida por el equipo sismológico y recursos configurados para el municipio de La Paz.</p></div><Link href="/mapa"><Button variant="outline">← Ver mapa sísmico</Button></Link></header>
    {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
    {mensaje && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{mensaje}</div>}
    <Card title={incluirCerradas ? 'Historial de alertas' : 'Alertas activas'} subtitle="Si no existen alertas, continúa aplicando las recomendaciones preventivas habituales.">
      <div className="mb-4 flex gap-2">
        <Button variant={!incluirCerradas ? 'primary' : 'outline'} onClick={() => setIncluirCerradas(false)}>Solo activas</Button>
        <Button variant={incluirCerradas ? 'primary' : 'outline'} onClick={() => setIncluirCerradas(true)}>Todas</Button>
      </div>
      {cargando ? <p className="text-sm text-zinc-500">Consultando alertas…</p> : alertas.length === 0 ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5"><strong className="text-emerald-900">Sin alertas sísmicas activas</strong><p className="mt-1 text-sm text-emerald-800">No hay comunicados de emergencia vigentes en este momento.</p></div> : <div className="space-y-3">{alertas.map((a) => <article key={a.idAlerta} className="rounded-lg border border-orange-200 bg-orange-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-orange-950">{a.nivel}</strong><time className="text-xs text-zinc-600">{new Date(a.fechaEmision).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}</time></div><p className="mt-2 text-sm text-zinc-800">{a.mensaje}</p><p className="mt-2 text-xs text-zinc-600">Cobertura: {a.coberturaGlobal ? 'Todo el municipio' : a.macrodistritos.join(', ') || 'No especificada'}{a.idSismo ? ` · Evento #${a.idSismo}${a.magnitud !== null ? ` · M ${a.magnitud}` : ''}` : ''}</p></article>)}</div>}
    </Card>
    <section className="space-y-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 className="text-2xl font-bold">Puntos de Evacuación</h2><p className="text-sm text-zinc-500">Zonas seguras georreferenciadas en el municipio de La Paz</p></div><select value={filtroMacro} onChange={(e) => setFiltroMacro(e.target.value)} className="min-h-11 rounded-lg border border-zinc-300 bg-white px-3"><option value="">Todos los macrodistritos</option>{macros.map((m) => <option key={m.idMacrodistrito}>{m.nombre}</option>)}</select></div>
      {puntos.length === 0 ? <p className="rounded-lg border bg-white p-6 text-sm text-zinc-500">Aún no existen puntos de evacuación verificados en el sistema.</p> : <div className="grid gap-5 lg:grid-cols-[2fr_1fr]"><EvacuationMap puntos={puntosVisibles}/><div className="h-[425px] space-y-3 overflow-y-auto pr-2">{puntosVisibles.map((p) => <article key={p.idPunto} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"><div className="flex justify-between gap-2"><strong>⌖ {p.nombre}</strong><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">{p.macrodistrito}</span></div><p className="mt-2 text-xs text-zinc-600">{p.direccion || 'Dirección no registrada'}</p><p className="mt-3 text-xs text-zinc-500">{p.descripcion || `Capacidad estimada: ${p.capacidad ?? 'No informada'}`}</p><a className="mt-3 inline-block text-sm font-semibold text-orange-600" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${p.latitud},${p.longitud}`}>Abrir en Google Maps ↗</a></article>)}</div></div>}
    </section>
    {esSismologo && <section className="space-y-4"><div><h2 className="text-2xl font-bold">Gestión de Alertas Sísmicas</h2><p className="text-sm text-zinc-500">Emisión oficial y control de ciclo de vida de alertas</p></div><Card title="🛡 Emitir Nueva Alerta"><form onSubmit={crearAlerta} className="space-y-4"><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm font-medium">Título<input required maxLength={200} value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} placeholder="Ej. Sismo de magnitud 5.4 en zona Sur" className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3 focus:ring-orange-500/15" /></label><label className="block text-sm font-medium">Gravedad<select required value={form.idNivelAlerta} onChange={(e) => setForm({ ...form, idNivelAlerta: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3"><option value="">Seleccionar gravedad</option>{niveles.map((n) => <option key={n.idNivelAlerta} value={n.idNivelAlerta}>{n.nombre}{n.nombre === 'Moderada' ? ' (Precaución)' : ''}</option>)}</select></label></div><label className="block text-sm font-medium">Mensaje Oficial e Instrucciones<textarea required minLength={5} maxLength={2000} value={form.mensaje} onChange={(e) => setForm({ ...form, mensaje: e.target.value })} placeholder="Indique recomendaciones y puntos de evacuación..." className="mt-1 min-h-28 w-full rounded-lg border border-zinc-300 p-3" /></label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.coberturaGlobal} onChange={(e) => setForm({ ...form, coberturaGlobal: e.target.checked, macrodistritos: [] })} /> Aplica a toda la ciudad de La Paz</label>{!form.coberturaGlobal && <div className="flex flex-wrap gap-2">{macros.map((m) => <button type="button" key={m.idMacrodistrito} onClick={() => alternarMacro(m.idMacrodistrito)} className={`min-h-11 rounded-lg border px-3 text-sm ${form.macrodistritos.includes(m.idMacrodistrito) ? 'border-orange-500 bg-orange-50 text-orange-800' : 'border-zinc-300 bg-white'}`}>{m.nombre}</button>)}</div>}<Button type="submit" variant="severe">Emitir Alerta Oficial</Button></form></Card></section>}
    {esSismologo && alertas.some((a) => a.estado === 'Activa') && <Card title="Control de alertas vigentes" subtitle="Cerrar una alerta la conserva en el historial y la retira de la vista pública activa."><div className="space-y-2">{alertas.filter((a) => a.estado === 'Activa').map((a) => <div key={a.idAlerta} className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 p-3 sm:flex-row sm:items-center"><div><p className="font-semibold">{a.titulo || `Alerta ${a.nivel}`}</p><p className="text-xs text-zinc-500">Emitida {new Date(a.fechaEmision).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}</p></div><Button variant="outline" onClick={() => void cerrarAlerta(a.idAlerta)}>Cerrar alerta</Button></div>)}</div></Card>}
  </div>;
}
