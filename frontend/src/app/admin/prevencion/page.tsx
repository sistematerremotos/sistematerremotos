'use client';

import { FormEvent, useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { ProtectedRoute } from '../../../components/auth/ProtectedRoute';

export default function AdminPrevencionPage() {
  const [data, setData] = useState<any>({ guias: [], contactos: [] });
  const [form, setForm] = useState<any>({ fase: 'Antes', titulo: '', contenido: '' });
  const [contacto, setContacto] = useState({ nombre: '', areaSoporte: '', telefono: '' });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  async function cargar() { try { setData(await apiFetch('/prevencion/admin/contenidos')); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar el contenido'); } }
  useEffect(() => { void cargar(); }, []);

  async function guardarGuia(e: FormEvent) {
    e.preventDefault(); setError(''); setExito('');
    try { await apiFetch('/prevencion/admin/contenidos', { method: form.idGuia ? 'PATCH' : 'POST', body: JSON.stringify(form) }); setForm({ fase: 'Antes', titulo: '', contenido: '' }); setExito('Guía guardada correctamente.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la guía'); }
  }
  async function guardarContacto(e: FormEvent) {
    e.preventDefault(); setError(''); setExito('');
    try { await apiFetch('/prevencion/admin/contenidos', { method: 'POST', body: JSON.stringify(contacto) }); setContacto({ nombre: '', areaSoporte: '', telefono: '' }); setExito('Contacto agregado correctamente.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar el contacto'); }
  }
  async function alternar(g: any) {
    setError(''); setExito('');
    try { await apiFetch('/prevencion/admin/contenidos', { method: 'PATCH', body: JSON.stringify({ idGuia: g.id, activa: !g.activa }) }); setExito('Estado de la guía actualizado.'); await cargar(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo actualizar la guía'); }
  }

  return <ProtectedRoute requiredRoles={['Administrador']}><div className="mx-auto max-w-4xl space-y-5">
    <h1 className="text-2xl font-bold">Contenido preventivo</h1>
    {error && <p role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {exito && <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{exito}</p>}
    <Card title={form.idGuia ? 'Editar guía' : 'Nueva guía'}><form onSubmit={guardarGuia} className="space-y-3"><select className="min-h-11 rounded border px-3" value={form.fase} onChange={(e) => setForm({ ...form, fase: e.target.value })}>{['Antes', 'Durante', 'Después'].map((x) => <option key={x}>{x}</option>)}</select><input required maxLength={200} className="block min-h-11 w-full rounded border px-3" placeholder="Título" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} /><textarea required className="block min-h-32 w-full rounded border p-3" placeholder="Contenido" value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} /><Button type="submit">Guardar guía</Button></form></Card>
    <Card title="Guías existentes"><ul className="divide-y">{data.guias.map((g: any) => <li key={g.id} className="flex justify-between gap-3 py-3"><span>{g.fase}: {g.titulo} {g.activa ? '' : '(inactiva)'}</span><div className="flex gap-2"><Button variant="outline" onClick={() => setForm({ idGuia: g.id, fase: g.fase, titulo: g.titulo, contenido: g.contenido })}>Editar</Button><Button variant="outline" onClick={() => alternar(g)}>{g.activa ? 'Desactivar' : 'Activar'}</Button></div></li>)}</ul></Card>
    <Card title="Directorio institucional"><form onSubmit={guardarContacto} className="space-y-2"><input required className="min-h-11 w-full rounded border px-3" placeholder="Entidad" value={contacto.nombre} onChange={(e) => setContacto({ ...contacto, nombre: e.target.value })} /><input required className="min-h-11 w-full rounded border px-3" placeholder="Área de soporte" value={contacto.areaSoporte} onChange={(e) => setContacto({ ...contacto, areaSoporte: e.target.value })} /><input className="min-h-11 w-full rounded border px-3" placeholder="Teléfono" value={contacto.telefono} onChange={(e) => setContacto({ ...contacto, telefono: e.target.value })} /><Button type="submit">Agregar contacto</Button></form><ul className="mt-3 space-y-2">{data.contactos.map((c: any) => <li key={c.id}>{c.nombre} · {c.areaSoporte} · {c.telefono || 'Sin teléfono'}</li>)}</ul></Card>
  </div></ProtectedRoute>;
}
