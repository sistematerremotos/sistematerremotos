'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { apiFetch } from '../../lib/api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export default function PrevencionPage() {
  const [eventos, setEventos] = useState<any[]>([]);
  const [guias, setGuias] = useState<any[]>([]);
  const [q, setQ] = useState({ desde: '', hasta: '', magnitudMin: '', magnitudMax: '', ubicacion: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams(Object.entries(q).filter(([,v]) => v).map(([k,v]) => [k, String(v)]));
      const [history, guideData] = await Promise.all([
        apiFetch(`/prevencion/historial?${params}`), apiFetch('/prevencion/guias'),
      ]);
      setEventos(history); setGuias(guideData);
    } catch (e: any) { setError(e.message || 'No se pudo cargar la información'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  return <div className="max-w-6xl mx-auto space-y-6">
    <header><p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Información preventiva</p><h1 className="text-2xl font-bold text-zinc-900">Prevención sísmica</h1><p className="text-sm text-zinc-600">Guías preventivas y consulta de recurrencia sísmica regional.</p><nav aria-label="Acceso a alertas activas" className="mt-3"><Link href="/alertas" className="inline-flex min-h-11 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800">Ver alertas activas</Link></nav><p className="mt-2 text-xs text-zinc-500">Historial enlazado al catálogo de boletines del Observatorio San Calixto.</p></header>
    {error && <div role="status" className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm">{error}</div>}

    <Card title="Historial sísmico" subtitle="Eventos publicados y revisados. Filtra por fecha, magnitud o ubicación.">
      <form onSubmit={e => { e.preventDefault(); load(); }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        <label className="text-xs text-zinc-600">Desde<input type="date" value={q.desde} onChange={e=>setQ({...q,desde:e.target.value})} className="mt-1 block w-full min-h-11 rounded border px-3 text-sm" /></label>
        <label className="text-xs text-zinc-600">Hasta<input type="date" value={q.hasta} onChange={e=>setQ({...q,hasta:e.target.value})} className="mt-1 block w-full min-h-11 rounded border px-3 text-sm" /></label>
        <label className="text-xs text-zinc-600">Magnitud mínima<input type="number" step="0.1" min="0" value={q.magnitudMin} onChange={e=>setQ({...q,magnitudMin:e.target.value})} className="mt-1 block w-full min-h-11 rounded border px-3 text-sm" /></label>
        <label className="text-xs text-zinc-600">Magnitud máxima<input type="number" step="0.1" min="0" value={q.magnitudMax} onChange={e=>setQ({...q,magnitudMax:e.target.value})} className="mt-1 block w-full min-h-11 rounded border px-3 text-sm" /></label>
        <label className="text-xs text-zinc-600">Ubicación<input value={q.ubicacion} onChange={e=>setQ({...q,ubicacion:e.target.value})} placeholder="Ej. La Paz" className="mt-1 block w-full min-h-11 rounded border px-3 text-sm" /></label>
        <div className="sm:col-span-2 lg:col-span-5"><Button type="submit" variant="accent">Aplicar filtros</Button><span className="ml-3 text-xs text-zinc-500">{eventos.length ? `Se muestran ${eventos.length} de ${eventos[0].totalDisponibles} eventos coincidentes.` : 'Hasta 200 eventos por consulta.'} Hora local de Bolivia (BOT).</span></div>
      </form>
      {loading ? <p className="text-sm text-zinc-500">Cargando historial…</p> : eventos.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-zinc-500 border-b"><th className="py-2">Fecha y hora (BOT)</th><th>Magnitud</th><th>Profundidad</th><th>Ubicación</th><th>Coordenadas</th><th>Fuente</th></tr></thead><tbody>{eventos.map((s:any)=><tr key={s.idSismo} className="border-b last:border-0"><td className="py-3">{new Date(s.fechaHoraUtc).toLocaleString('es-BO',{timeZone:'America/La_Paz'})}</td><td>{Number(s.magnitud).toFixed(1)}</td><td>{s.profundidadKm == null ? 'N/D' : `${s.profundidadKm} km`}</td><td>{s.ubicacion}</td><td>{s.latitud}, {s.longitud}</td><td>{s.enlaceFuente?<a href={s.enlaceFuente} target="_blank" rel="noreferrer" className="text-orange-700 underline">{s.fuente||'Ver boletín'}</a>:s.fuente||'Sin referencia'}</td></tr>)}</tbody></table></div> : <p className="text-sm text-zinc-500 py-4">No hay eventos que coincidan con los filtros.</p>}
    </Card>

    <Card title="Guías de prevención" subtitle="Recomendaciones prácticas para antes, durante y después de un sismo.">
      <div className="mb-4 flex justify-end"><a href="/guias/guia-completa-prevencion-sismica.pdf" download className="inline-flex min-h-11 items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900/20">Descargar guía completa (PDF)</a></div>
      <div className="grid gap-3 md:grid-cols-3">{[
        { fase: 'Antes', slug: 'antes-del-sismo', image: 'antes' },
        { fase: 'Durante', slug: 'durante-el-sismo', image: 'durante' },
        { fase: 'Después', slug: 'despues-del-sismo', image: 'despues' },
      ].map(({ fase, slug, image }) => {
        const faseGuias = guias.filter((g: any) => g.fase === fase);
        return <section key={fase} className="flex flex-col rounded-lg border border-zinc-200 p-4"><h2 className="font-bold text-zinc-900 mb-3">{fase}</h2><Image src={`/guias/ilustracion-${image}.png`} width={1536} height={1024} alt={`Ilustración de prevención sísmica: ${fase.toLowerCase()}`} className="mb-4 h-36 w-full rounded-lg object-cover" loading="lazy"/><div className="mb-4 flex-1 space-y-4">{faseGuias.length ? faseGuias.map((g: any) => <article key={g.idGuia}><h3 className="text-sm font-semibold">{g.titulo}</h3><p className="text-sm text-zinc-600 mt-1">{g.contenido}</p></article>) : <p className="text-sm text-zinc-600">Descarga el manual para consultar esta guía sin conexión.</p>}</div><a href={`/guias/guia-${slug}.pdf`} download className="inline-flex min-h-11 items-center justify-center rounded-lg border border-orange-300 px-3 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-50 focus:outline-none focus:ring-2 focus:ring-orange-500/20">Descargar guía {fase.toLowerCase()} (PDF)</a></section>;
      })}</div>
    </Card>

  </div>;
}


