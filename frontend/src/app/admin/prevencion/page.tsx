'use client';

import { FormEvent, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { apiFetch } from '../../../lib/api';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { ProtectedRoute } from '../../../components/auth/ProtectedRoute';
import type { PuntoEvacuacion } from '../../../components/mapa/EvacuationMap';

const EvacuationMap = dynamic(() => import('../../../components/mapa/EvacuationMap'), { ssr: false, loading: () => <div className="h-[230px] animate-pulse rounded-lg bg-zinc-100" /> });

export default function AdminPrevencionPage() {
  const [data, setData] = useState<any>({ guias: [], contactos: [] });
  const [form, setForm] = useState<any>({ fase: 'Antes', titulo: '', contenido: '' });
  const [contacto, setContacto] = useState({ nombre: '', areaSoporte: '', telefono: '' });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [puntos, setPuntos] = useState<PuntoEvacuacion[]>([]);
  const [macros, setMacros] = useState<Array<{ idMacrodistrito: number; nombre: string }>>([]);
  const [punto, setPunto] = useState({ nombre: '', direccion: '', descripcion: '', idMacrodistrito: '', latitud: -16.4897, longitud: -68.1193, capacidad: '' });
  const [editandoPunto, setEditandoPunto] = useState<number | null>(null);
  const [editandoContacto, setEditandoContacto] = useState<number | null>(null);

  async function cargar() { try { const [contenido, listaPuntos, listaMacros] = await Promise.all([apiFetch('/prevencion/admin/contenidos'), apiFetch<PuntoEvacuacion[]>('/prevencion/admin/puntos-evacuacion'), apiFetch<Array<{ idMacrodistrito: number; nombre: string }>>('/prevencion/macrodistritos')]); setData(contenido); setPuntos(listaPuntos); setMacros(listaMacros); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar el contenido'); } }
  useEffect(() => { void cargar(); }, []);

  async function guardarGuia(e: FormEvent) {
    e.preventDefault(); setError(''); setExito('');
    try { await apiFetch('/prevencion/admin/contenidos', { method: form.idGuia ? 'PATCH' : 'POST', body: JSON.stringify(form) }); setForm({ fase: 'Antes', titulo: '', contenido: '' }); setExito('Guía guardada correctamente.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la guía'); }
  }
  async function guardarContacto(e: FormEvent) {
    e.preventDefault(); setError(''); setExito('');
    try { await apiFetch('/prevencion/admin/contenidos', { method: editandoContacto ? 'PATCH' : 'POST', body: JSON.stringify({ ...contacto, idContacto: editandoContacto || undefined }) }); setContacto({ nombre: '', areaSoporte: '', telefono: '' }); setEditandoContacto(null); setExito('Contacto guardado correctamente.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar el contacto'); }
  }
  async function alternar(g: any) {
    setError(''); setExito('');
    try { await apiFetch('/prevencion/admin/contenidos', { method: 'PATCH', body: JSON.stringify({ idGuia: g.id, activa: !g.activa }) }); setExito('Estado de la guía actualizado.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo actualizar la guía'); }
  }

  async function guardarPunto(e: FormEvent) {
    e.preventDefault(); setError(''); setExito('');
    try { await apiFetch(`/prevencion/admin/puntos-evacuacion${editandoPunto ? `/${editandoPunto}` : ''}`, { method: editandoPunto ? 'PATCH' : 'POST', body: JSON.stringify({ ...punto, idMacrodistrito: Number(punto.idMacrodistrito), capacidad: punto.capacidad ? Number(punto.capacidad) : undefined }) }); setPunto({ nombre: '', direccion: '', descripcion: '', idMacrodistrito: '', latitud: -16.4897, longitud: -68.1193, capacidad: '' }); setEditandoPunto(null); setExito('Punto de evacuación guardado correctamente.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar el punto'); }
  }
  async function alternarPunto(p: PuntoEvacuacion) {
    try { await apiFetch(`/prevencion/admin/puntos-evacuacion/${p.idPunto}`, { method: 'PATCH', body: JSON.stringify({ activo: !p.activo }) }); setExito('Estado del punto actualizado.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo actualizar el punto'); }
  }
  function editarPunto(p: PuntoEvacuacion) {
    setEditandoPunto(p.idPunto);
    setPunto({ nombre: p.nombre, direccion: p.direccion || '', descripcion: p.descripcion || '', idMacrodistrito: String(p.idMacrodistrito || ''), latitud: p.latitud, longitud: p.longitud, capacidad: p.capacidad ? String(p.capacidad) : '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function editarContacto(c: any) {
    setEditandoContacto(c.id);
    setContacto({ nombre: c.nombre, areaSoporte: c.areaSoporte, telefono: c.telefono || '' });
  }
  async function alternarContacto(c: any) {
    try { await apiFetch('/prevencion/admin/contenidos', { method: 'PATCH', body: JSON.stringify({ idContacto: c.id, contactoActivo: !c.activa }) }); setExito('Estado del contacto actualizado.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo actualizar el contacto'); }
  }

  return <ProtectedRoute requiredRoles={['Administrador']}><div className="mx-auto max-w-6xl space-y-5">
    <div><h1 className="text-2xl font-bold">Panel de Administración</h1><p className="text-sm text-zinc-500">Gestión de puntos seguros y líneas de emergencia</p></div>
    {error && <p role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {exito && <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{exito}</p>}
    <Card title="Registrar Punto de Evacuación" subtitle="Haz clic en el mapa para fijar automáticamente las coordenadas. Los puntos inactivos no se muestran en el mapa público."><form onSubmit={guardarPunto} className="grid gap-5 lg:grid-cols-[1fr_1fr]"><div className="space-y-3"><input required maxLength={100} className="min-h-11 w-full rounded-lg border border-zinc-300 px-3" placeholder="Nombre del punto (Ej. Plaza Murillo)" value={punto.nombre} onChange={(e) => setPunto({ ...punto, nombre: e.target.value })}/><input maxLength={255} className="min-h-11 w-full rounded-lg border border-zinc-300 px-3" placeholder="Dirección exacta" value={punto.direccion} onChange={(e) => setPunto({ ...punto, direccion: e.target.value })}/><textarea maxLength={500} className="min-h-20 w-full rounded-lg border border-zinc-300 p-3" placeholder="Descripción del lugar seguro" value={punto.descripcion} onChange={(e) => setPunto({ ...punto, descripcion: e.target.value })}/><select required value={punto.idMacrodistrito} onChange={(e) => setPunto({ ...punto, idMacrodistrito: e.target.value })} className="min-h-11 w-full rounded-lg border border-zinc-300 px-3"><option value="">Macrodistrito...</option>{macros.map((m) => <option key={m.idMacrodistrito} value={m.idMacrodistrito}>{m.nombre}</option>)}</select><div className="grid grid-cols-2 gap-3"><input readOnly value={punto.latitud} className="min-h-11 rounded-lg border border-zinc-300 bg-zinc-50 px-3"/><input readOnly value={punto.longitud} className="min-h-11 rounded-lg border border-zinc-300 bg-zinc-50 px-3"/></div><input type="number" min="1" value={punto.capacidad} onChange={(e) => setPunto({ ...punto, capacidad: e.target.value })} placeholder="Capacidad estimada" className="min-h-11 w-full rounded-lg border border-zinc-300 px-3"/><Button type="submit" variant="accent">＋ Guardar Punto</Button></div><EvacuationMap seleccion={{ latitud: punto.latitud, longitud: punto.longitud }} onPick={(latitud, longitud) => setPunto({ ...punto, latitud, longitud })} altura="h-[330px]"/></form></Card>
    <Card title="Puntos registrados"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-zinc-50 text-xs uppercase text-zinc-500"><tr><th className="p-3">Nombre</th><th className="p-3">Macrodistrito</th><th className="p-3">Coordenadas (lat, lng)</th><th className="p-3">Estado</th><th className="p-3">Acciones</th></tr></thead><tbody className="divide-y">{puntos.map((p) => <tr key={p.idPunto}><td className="p-3 font-semibold">{p.nombre}</td><td className="p-3">{p.macrodistrito}</td><td className="p-3 font-mono text-xs">{p.latitud}, {p.longitud}</td><td className="p-3">{p.activo ? 'Activo' : 'Inactivo'}</td><td className="p-3"><div className="flex gap-2"><Button variant="outline" onClick={() => editarPunto(p)}>Editar</Button><Button variant="outline" onClick={() => alternarPunto(p)}>{p.activo ? 'Desactivar' : 'Activar'}</Button></div></td></tr>)}</tbody></table></div></Card>
    <h2 className="pt-4 text-xl font-bold">Contenido preventivo y directorio</h2>
    <Card title={form.idGuia ? 'Editar guía' : 'Nueva guía'}><form onSubmit={guardarGuia} className="space-y-3"><select className="min-h-11 rounded border px-3" value={form.fase} onChange={(e) => setForm({ ...form, fase: e.target.value })}>{['Antes', 'Durante', 'Después'].map((x) => <option key={x}>{x}</option>)}</select><input required maxLength={200} className="block min-h-11 w-full rounded border px-3" placeholder="Título" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} /><textarea required className="block min-h-32 w-full rounded border p-3" placeholder="Contenido" value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} /><Button type="submit">Guardar guía</Button></form></Card>
    <Card title="Guías existentes"><ul className="divide-y">{data.guias.map((g: any) => <li key={g.id} className="flex justify-between gap-3 py-3"><span>{g.fase}: {g.titulo} {g.activa ? '' : '(inactiva)'}</span><div className="flex gap-2"><Button variant="outline" onClick={() => setForm({ idGuia: g.id, fase: g.fase, titulo: g.titulo, contenido: g.contenido })}>Editar</Button><Button variant="outline" onClick={() => alternar(g)}>{g.activa ? 'Desactivar' : 'Activar'}</Button></div></li>)}</ul></Card>
    <Card title="Directorio institucional"><form onSubmit={guardarContacto} className="space-y-2"><input required className="min-h-11 w-full rounded border px-3" placeholder="Entidad" value={contacto.nombre} onChange={(e) => setContacto({ ...contacto, nombre: e.target.value })} /><input required className="min-h-11 w-full rounded border px-3" placeholder="Área de soporte" value={contacto.areaSoporte} onChange={(e) => setContacto({ ...contacto, areaSoporte: e.target.value })} /><input className="min-h-11 w-full rounded border px-3" placeholder="Teléfono" value={contacto.telefono} onChange={(e) => setContacto({ ...contacto, telefono: e.target.value })} /><div className="flex gap-2"><Button type="submit">{editandoContacto ? 'Guardar cambios' : 'Agregar contacto'}</Button>{editandoContacto && <Button type="button" variant="outline" onClick={() => { setEditandoContacto(null); setContacto({ nombre: '', areaSoporte: '', telefono: '' }); }}>Cancelar</Button>}</div></form><ul className="mt-3 space-y-2">{data.contactos.map((c: any) => <li key={c.id} className="flex flex-col justify-between gap-2 border-t py-3 sm:flex-row sm:items-center"><span>{c.nombre} · {c.areaSoporte} · {c.telefono || 'Sin teléfono'} {!c.activa && '(inactivo)'}</span><div className="flex gap-2"><Button variant="outline" onClick={() => editarContacto(c)}>Editar</Button><Button variant="outline" onClick={() => void alternarContacto(c)}>{c.activa ? 'Desactivar' : 'Activar'}</Button></div></li>)}</ul></Card>
  </div></ProtectedRoute>;
}
