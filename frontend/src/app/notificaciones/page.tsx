'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { apiFetch } from '../../lib/api';

type Notificacion = { id: number; idAlerta: number | null; mensaje: string; fechaEnvio: string; leida: boolean; fechaLectura: string | null };

export default function NotificacionesPage() {
  const [items, setItems] = useState<Notificacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  async function cargar() {
    setCargando(true); setError('');
    try { setItems(await apiFetch<Notificacion[]>('/prevencion/notificaciones')); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar las notificaciones'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  async function marcarLeida(id: number) {
    try {
      await apiFetch(`/prevencion/notificaciones/${id}/leida`, { method: 'PATCH' });
      setItems((actuales) => actuales.map((n) => n.id === id ? { ...n, leida: true, fechaLectura: new Date().toISOString() } : n));
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo actualizar la notificación'); }
  }

  return <ProtectedRoute><div className="mx-auto max-w-4xl space-y-5">
    <div><h1 className="text-2xl font-bold">Mis zonas y notificaciones</h1><p className="text-sm text-zinc-500">Avisos emitidos para los macrodistritos a los que estás suscrito.</p></div>
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <Card title="Bandeja de notificaciones">
      {cargando ? <p className="text-sm text-zinc-500">Consultando notificaciones…</p> : items.length === 0 ? <p className="rounded-lg border border-zinc-200 p-5 text-sm text-zinc-500">Todavía no tienes notificaciones. Puedes seleccionar tus zonas desde Mi Perfil.</p> : <div className="space-y-3">{items.map((n) => <article key={n.id} className={`rounded-lg border p-4 ${n.leida ? 'border-zinc-200 bg-zinc-50' : 'border-orange-300 bg-orange-50'}`}><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><span className={`rounded-full px-2 py-1 text-xs font-bold ${n.leida ? 'bg-zinc-200 text-zinc-700' : 'bg-orange-200 text-orange-900'}`}>{n.leida ? 'Leída' : 'Nueva'}</span><p className="mt-3 text-sm text-zinc-800">{n.mensaje}</p><time className="mt-2 block text-xs text-zinc-500">{new Date(n.fechaEnvio).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}</time></div>{!n.leida && <Button variant="outline" onClick={() => void marcarLeida(n.id)}>Marcar como leída</Button>}</div></article>)}</div>}
    </Card>
  </div></ProtectedRoute>;
}
