'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { apiFetch } from '../../lib/api';

type Reporte = { idReporte: number; fechaReporte: string; macrodistrito: string; grado: number; numeroRomano: string; intensidad: string; estado: string; ciudadano: string; comentario?: string };

export default function AuditoriaPage() {
  const [reportes, setReportes] = useState<Reporte[]>([]); const [error, setError] = useState('');
  const cargar = useCallback(() => apiFetch<Reporte[]>('/reportes').then(setReportes).catch((e) => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  const resolver = async (id: number, estado: 'Validado' | 'Rechazado') => { try { await apiFetch(`/reportes/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }); await cargar(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo actualizar'); } };
  return <ProtectedRoute requiredRoles={['Sismólogo', 'Administrador']}><div className="space-y-6 max-w-6xl mx-auto">
    <div className="flex justify-between gap-4"><div><h1 className="text-2xl font-bold">Auditoría y validación de reportes ciudadanos</h1><p className="text-sm text-zinc-500">Inspección técnica y dictamen de reportes de campo.</p></div><Link href="/dashboard"><Button variant="outline">← Volver al panel</Button></Link></div>
    {error && <div className="rounded border border-rose-200 bg-rose-50 p-4 text-rose-700">{error}</div>}
    <Card title="Bandeja de reportes recibidos"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b bg-zinc-50 text-xs uppercase text-zinc-500"><th className="p-3">ID reporte</th><th className="p-3">Macrodistrito</th><th className="p-3">Intensidad MMI</th><th className="p-3">Fecha / hora</th><th className="p-3">Estado</th><th className="p-3 text-right">Dictamen</th></tr></thead><tbody className="divide-y">{reportes.map((r) => <tr key={r.idReporte}><td className="p-3 font-mono">#REP-{String(r.idReporte).padStart(3, '0')}</td><td className="p-3 font-medium">{r.macrodistrito}</td><td className="p-3"><Badge variant="warning">Grado {r.numeroRomano} ({r.intensidad})</Badge></td><td className="p-3 text-xs text-zinc-500">{new Date(r.fechaReporte).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })} BOT</td><td className="p-3"><span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-bold">{r.estado}</span></td><td className="p-3"><div className="flex justify-end gap-2"><Button variant="accent" disabled={r.estado !== 'Pendiente'} onClick={() => resolver(r.idReporte, 'Validado')}>Validar</Button><Button variant="outline" disabled={r.estado !== 'Pendiente'} onClick={() => resolver(r.idReporte, 'Rechazado')}>Rechazar</Button></div></td></tr>)}{!reportes.length && <tr><td colSpan={6} className="p-8 text-center text-zinc-500">No hay reportes registrados.</td></tr>}</tbody></table></div></Card>
  </div></ProtectedRoute>;
}
