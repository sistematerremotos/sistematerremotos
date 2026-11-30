'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, getStoredUser } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

type Alerta = { idAlerta: number; mensaje: string; coberturaGlobal: boolean; fechaEmision: string; idNivelAlerta: number; nivel: string; color: string | null; estado: string; idSismo: number | null; magnitud: number | null; macrodistritos: string[] };
type Punto = { idPunto: number; nombre: string; direccion: string | null; latitud: number; longitud: number; capacidad: number | null; macrodistrito: string; estado: string };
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
  const [form, setForm] = useState({ mensaje: '', idNivelAlerta: '', coberturaGlobal: true, macrodistritos: [] as number[] });
  const esSismologo = getStoredUser()?.roles?.includes('Sismólogo') ?? false;

  async function cargar() {
    setCargando(true); setError('');
    try {
      const [a, p, m, n] = await Promise.all([
        apiFetch<Alerta[]>('/prevencion/alertas'),
        apiFetch<Punto[]>('/prevencion/puntos-evacuacion'),
        apiFetch<Macro[]>('/prevencion/macrodistritos'),
        apiFetch<Nivel[]>('/prevencion/niveles-alerta'),
      ]);
      setAlertas(a); setPuntos(p); setMacros(m); setNiveles(n);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar la información de emergencia'); }
    finally { setCargando(false); }
  }

  useEffect(() => { void cargar(); }, []);

  async function crearAlerta(e: FormEvent) {
    e.preventDefault(); setError(''); setMensaje('');
    try {
      const resultado = await apiFetch<{ idAlerta: number; notificacionesCreadas: number }>('/prevencion/alertas', {
        method: 'POST',
        body: JSON.stringify({ mensaje: form.mensaje, idNivelAlerta: Number(form.idNivelAlerta), coberturaGlobal: form.coberturaGlobal, macrodistritos: form.coberturaGlobal ? [] : form.macrodistritos }),
      });
      setMensaje(`Alerta #${resultado.idAlerta} publicada; ${resultado.notificacionesCreadas} notificaciones generadas.`);
      setForm({ mensaje: '', idNivelAlerta: '', coberturaGlobal: true, macrodistritos: [] });
      await cargar();
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo publicar la alerta'); }
  }

  const alternarMacro = (id: number) => setForm((actual) => ({ ...actual, macrodistritos: actual.macrodistritos.includes(id) ? actual.macrodistritos.filter((x) => x !== id) : [...actual.macrodistritos, id] }));

  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><h1 className="text-2xl font-bold">Alertas y puntos de evacuación</h1><p className="text-sm text-zinc-600">Información vigente emitida por el equipo sismológico y recursos configurados para el municipio de La Paz.</p></div><Link href="/mapa"><Button variant="outline">← Ver mapa sísmico</Button></Link></header>
    {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
    {mensaje && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{mensaje}</div>}
    <Card title="Alertas activas" subtitle="Si no existen alertas, continúa aplicando las recomendaciones preventivas habituales.">
      {cargando ? <p className="text-sm text-zinc-500">Consultando alertas…</p> : alertas.length === 0 ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5"><strong className="text-emerald-900">Sin alertas sísmicas activas</strong><p className="mt-1 text-sm text-emerald-800">No hay comunicados de emergencia vigentes en este momento.</p></div> : <div className="space-y-3">{alertas.map((a) => <article key={a.idAlerta} className="rounded-lg border border-orange-200 bg-orange-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-orange-950">{a.nivel}</strong><time className="text-xs text-zinc-600">{new Date(a.fechaEmision).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}</time></div><p className="mt-2 text-sm text-zinc-800">{a.mensaje}</p><p className="mt-2 text-xs text-zinc-600">Cobertura: {a.coberturaGlobal ? 'Todo el municipio' : a.macrodistritos.join(', ') || 'No especificada'}{a.idSismo ? ` · Evento #${a.idSismo}${a.magnitud !== null ? ` · M ${a.magnitud}` : ''}` : ''}</p></article>)}</div>}
    </Card>
    <Card title="Puntos de evacuación configurados" subtitle="Verifica el estado y la capacidad antes de desplazarte.">
      {puntos.length === 0 ? <p className="text-sm text-zinc-500">Aún no existen puntos de evacuación verificados en el sistema.</p> : <div className="grid gap-3 md:grid-cols-2">{puntos.map((p) => <article key={p.idPunto} className="rounded-lg border border-zinc-200 p-4"><div className="flex justify-between gap-2"><strong>{p.nombre}</strong><span className="text-xs font-semibold text-emerald-700">{p.estado}</span></div><p className="mt-1 text-sm text-zinc-600">{p.direccion || 'Dirección no registrada'} · {p.macrodistrito}</p><p className="mt-1 text-xs text-zinc-500">Capacidad: {p.capacidad ?? 'No informada'}</p><a className="mt-3 inline-block text-sm font-semibold text-orange-700 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.latitud}&mlon=${p.longitud}#map=17/${p.latitud}/${p.longitud}`}>Abrir ubicación en el mapa</a></article>)}</div>}
    </Card>
    {esSismologo && <Card title="Emitir alerta" subtitle="Función exclusiva del Sismólogo; enviará notificaciones a los ciudadanos suscritos."><form onSubmit={crearAlerta} className="space-y-4"><label className="block text-sm font-semibold">Nivel<select required value={form.idNivelAlerta} onChange={(e) => setForm({ ...form, idNivelAlerta: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3"><option value="">Seleccionar nivel</option>{niveles.map((n) => <option key={n.idNivelAlerta} value={n.idNivelAlerta}>{n.nombre}</option>)}</select></label><label className="block text-sm font-semibold">Mensaje<textarea required minLength={5} maxLength={2000} value={form.mensaje} onChange={(e) => setForm({ ...form, mensaje: e.target.value })} className="mt-1 min-h-28 w-full rounded-lg border border-zinc-300 p-3" /></label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.coberturaGlobal} onChange={(e) => setForm({ ...form, coberturaGlobal: e.target.checked, macrodistritos: [] })} /> Cobertura para todo el municipio</label>{!form.coberturaGlobal && <fieldset><legend className="mb-2 text-sm font-semibold">Macrodistritos</legend><div className="grid gap-2 sm:grid-cols-3">{macros.map((m) => <label key={m.idMacrodistrito} className="flex min-h-11 items-center gap-2 rounded border px-3 text-sm"><input type="checkbox" checked={form.macrodistritos.includes(m.idMacrodistrito)} onChange={() => alternarMacro(m.idMacrodistrito)} />{m.nombre}</label>)}</div></fieldset>}<Button type="submit" variant="accent">Publicar alerta</Button></form></Card>}
  </div>;
}
