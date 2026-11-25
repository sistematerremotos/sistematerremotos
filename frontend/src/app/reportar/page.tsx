'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { apiFetch } from '../../lib/api';

type Catalogos = { macrodistritos: Array<{ idMacrodistrito: number; nombre: string }>; intensidades: Array<{ idIntensidad: number; grado: number; numeroRomano: string; nombre: string }> };

export default function ReportarPage() {
  const [catalogos, setCatalogos] = useState<Catalogos>({ macrodistritos: [], intensidades: [] });
  const [form, setForm] = useState({ idMacrodistrito: '', idIntensidad: '', latitud: '-16.495600', longitud: '-68.133600', precisionGpsM: '10', comentario: '' });
  const [resultado, setResultado] = useState<{ idReporte: number; estado: string } | null>(null);
  const [error, setError] = useState(''); const [enviando, setEnviando] = useState(false);

  useEffect(() => { apiFetch<Catalogos>('/reportes/catalogos').then(setCatalogos).catch((e) => setError(e.message)); }, []);
  const actualizar = (campo: keyof typeof form, valor: string) => setForm({ ...form, [campo]: valor });
  const enviar = async (e: FormEvent) => {
    e.preventDefault(); setEnviando(true); setError('');
    try {
      const data = await apiFetch<{ reporte: { idReporte: number; estado: string } }>('/reportes', { method: 'POST', body: JSON.stringify({ idMacrodistrito: Number(form.idMacrodistrito), idIntensidad: Number(form.idIntensidad), latitud: Number(form.latitud), longitud: Number(form.longitud), precisionGpsM: Number(form.precisionGpsM), comentario: form.comentario.trim() || undefined }) });
      setResultado(data.reporte);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar el reporte'); }
    finally { setEnviando(false); }
  };

  return <ProtectedRoute><div className="space-y-6 max-w-3xl mx-auto">
    <div className="flex justify-between gap-4"><div><h1 className="text-2xl font-bold">Reportar percepción sísmica ciudadana</h1><p className="text-sm text-zinc-500">Registra la intensidad percibida con ubicación geográfica.</p></div><Link href="/dashboard"><Button variant="outline">← Volver</Button></Link></div>
    {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
    {resultado ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center"><h2 className="font-bold text-emerald-900">Reporte #{resultado.idReporte} registrado</h2><p className="text-sm text-emerald-700">Estado: {resultado.estado}. Ya está disponible para auditoría.</p><Button variant="outline" className="mt-4" onClick={() => setResultado(null)}>Enviar otro reporte</Button></div> :
    <Card title="Formulario de reporte ciudadano"><form onSubmit={enviar} className="space-y-4">
      <label className="block text-sm font-semibold">Macrodistrito<select required value={form.idMacrodistrito} onChange={(e) => actualizar('idMacrodistrito', e.target.value)} className="mt-1 w-full min-h-11 rounded-lg border p-2"><option value="">Seleccione</option>{catalogos.macrodistritos.map((x) => <option key={x.idMacrodistrito} value={x.idMacrodistrito}>{x.nombre}</option>)}</select></label>
      <label className="block text-sm font-semibold">Intensidad MMI<select required value={form.idIntensidad} onChange={(e) => actualizar('idIntensidad', e.target.value)} className="mt-1 w-full min-h-11 rounded-lg border p-2"><option value="">Seleccione</option>{catalogos.intensidades.map((x) => <option key={x.idIntensidad} value={x.idIntensidad}>{x.numeroRomano} — {x.nombre}</option>)}</select></label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4"><Input required label="Latitud" type="number" step="0.000001" value={form.latitud} onChange={(e) => actualizar('latitud', e.target.value)} /><Input required label="Longitud" type="number" step="0.000001" value={form.longitud} onChange={(e) => actualizar('longitud', e.target.value)} /><Input label="Precisión GPS (m)" type="number" min="0" value={form.precisionGpsM} onChange={(e) => actualizar('precisionGpsM', e.target.value)} /></div>
      <label className="block text-sm font-semibold">Comentario<textarea value={form.comentario} onChange={(e) => actualizar('comentario', e.target.value)} className="mt-1 w-full min-h-24 rounded-lg border p-3" placeholder="Describe lo que sentiste" /></label>
      <Button type="submit" variant="accent" className="w-full" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar reporte ciudadano'}</Button>
    </form></Card>}
  </div></ProtectedRoute>;
}
