'use client';

import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import type { LatLngBoundsExpression } from 'leaflet';

export type PublicSismo = { id: number; occurredAt: string; magnitude: number; magnitudeType: string; depthKm: number; latitude: number; longitude: number; location: string; country: string; department: string | null; province: string | null; municipality: { id: number; name: string } | null; macroDistrict: { id: number; name: string } | null; source: string; externalId: string | null; epicentralDistanceKm: number; urbanAreaDistanceKm: number | null; urbanAreaName: string | null; urbanAreaSource: string | null; urbanAreaOfficial: boolean };
export type ReporteValidado = { idReporte: number; fechaReporte: string; latitud: number; longitud: number; macrodistrito: string; grado: number; numeroRomano: string; intensidad: string; comentario?: string };

export const colorPorProfundidad = (profundidadKm: number) => profundidadKm <= 30 ? '#059669' : profundidadKm <= 70 ? '#ea580c' : '#e11d48';
export const etiquetaProfundidad = (profundidadKm: number) => profundidadKm <= 30 ? 'Superficial (0–30 km)' : profundidadKm <= 70 ? 'Intermedia (31–70 km)' : 'Profunda (>70 km)';
export const radioMetrosPorMagnitud = (magnitud: number) => Math.round(200 * Math.pow(1.85, Math.min(Math.max(magnitud, 1.5), 7.5) - 1.5));

const metrosAGradosLat = (metros: number) => metros / 111000;
const metrosAGradosLng = (metros: number, latitud: number) => metros / (111000 * Math.cos((latitud * Math.PI) / 180));

function EncuadreZonal({ evento }: { evento: PublicSismo }) {
  const map = useMap();
  useEffect(() => {
    const radio = Math.max(radioMetrosPorMagnitud(evento.magnitude), 1500) * 1.5;
    const dLat = metrosAGradosLat(radio);
    const dLng = metrosAGradosLng(radio, evento.latitude);
    map.flyToBounds([[evento.latitude - dLat, evento.longitude - dLng], [evento.latitude + dLat, evento.longitude + dLng]], { padding: [40, 40], maxZoom: 13, duration: 1.5 });
  }, [evento, map]);
  return null;
}

function BoundsInicial({ eventos }: { eventos: PublicSismo[] }) {
  const map = useMap();
  useEffect(() => {
    if (eventos.length) map.fitBounds(eventos.map((evento) => [evento.latitude, evento.longitude]) as LatLngBoundsExpression, { padding: [30, 30], maxZoom: 10 });
  }, [eventos, map]);
  return null;
}

function SismoCircle({ evento, emergencia, onSelect }: { evento: PublicSismo; emergencia: boolean; onSelect: (evento: PublicSismo) => void }) {
  const color = emergencia ? '#e11d48' : colorPorProfundidad(evento.depthKm);
  return <Circle center={[evento.latitude, evento.longitude]} radius={radioMetrosPorMagnitud(evento.magnitude)} pathOptions={{ color, fillColor: color, fillOpacity: emergencia ? 0.55 : 0.38, weight: emergencia ? 3 : 2 }} eventHandlers={{ click: () => onSelect(evento) }}>
    <Popup><div className="min-w-[200px] p-1">
      {emergencia && <div className="mb-1.5 animate-pulse rounded bg-rose-600 px-2 py-0.5 text-center text-[10px] font-extrabold uppercase tracking-wider text-white">🚨 Sismo en Tiempo Real</div>}
      <div className="mb-1.5 flex items-center justify-between gap-2"><span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white" style={{ backgroundColor: color }}>M {evento.magnitude.toFixed(1)} {evento.magnitudeType}</span><span className="text-[11px] font-semibold text-zinc-500">{evento.depthKm.toFixed(0)} km</span></div>
      <p className="mb-1 text-sm font-bold leading-tight text-zinc-900">{evento.location}</p>
      <p className="mb-2 text-xs text-zinc-600">{etiquetaProfundidad(evento.depthKm)}{evento.macroDistrict ? ` · Macrodistrito ${evento.macroDistrict.name}` : ''}</p>
      <div className="mb-3 space-y-0.5 border-t border-zinc-100 pt-1.5 text-[11px] text-zinc-500"><div>Plaza Murillo: <span className="font-medium text-zinc-700">{evento.epicentralDistanceKm} km</span></div><div>Coords: <span className="font-mono text-[10px] text-zinc-700">{evento.latitude.toFixed(4)}, {evento.longitude.toFixed(4)}</span></div></div>
      <button type="button" onClick={() => onSelect(evento)} className="flex min-h-[38px] w-full items-center justify-center rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800">Ver ficha técnica →</button>
    </div></Popup>
  </Circle>;
}

function LeyendaMapa() {
  return <div className="absolute bottom-5 left-3 z-[500] max-w-[240px] rounded-lg border border-zinc-200 bg-white/95 p-3 shadow-md backdrop-blur-sm">
    <div className="mb-2 border-b border-zinc-100 pb-1 text-xs font-bold uppercase tracking-wider text-zinc-900">Simbología Focal (WGS 84)</div>
    <div className="space-y-1.5 text-xs text-zinc-700">
      <div className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 rounded-full bg-emerald-600"/><span>Superficial: <strong>0–30 km</strong></span></div>
      <div className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 rounded-full bg-orange-600"/><span>Intermedia: <strong>31–70 km</strong></span></div>
      <div className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 rounded-full bg-rose-600"/><span>Profunda: <strong>&gt;70 km</strong></span></div>
      <div className="flex items-center gap-2"><span className="h-3.5 w-3.5 shrink-0 rounded-full bg-blue-600"/><span>Reporte ciudadano validado</span></div>
    </div>
    <div className="mt-2 border-t border-zinc-100 pt-1.5 text-[10px] leading-snug text-zinc-500">Diámetro circular proporcional a la <strong>magnitud</strong> (Mw/ML).</div>
  </div>;
}

export default function SeismicMap({ eventos, reportes = [], eventoActivo, onSelect }: { eventos: PublicSismo[]; reportes?: ReporteValidado[]; eventoActivo?: PublicSismo | null; onSelect: (evento: PublicSismo) => void }) {
  const eventosProyectados = eventoActivo ? [eventoActivo] : eventos;
  return <div className="relative h-[520px] w-full">
    <MapContainer center={[-16.4957, -68.1336]} zoom={8} className="h-full w-full" scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {!eventoActivo && <BoundsInicial eventos={eventosProyectados} />}
      {eventoActivo && <EncuadreZonal evento={eventoActivo} />}
      {eventosProyectados.map((evento) => <SismoCircle key={evento.id} evento={evento} emergencia={Boolean(eventoActivo && evento.id === eventoActivo.id)} onSelect={onSelect} />)}
      {!eventoActivo && reportes.map((reporte) => <CircleMarker key={`reporte-${reporte.idReporte}`} center={[reporte.latitud, reporte.longitud]} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 0.9 }}><Popup><strong>Reporte ciudadano validado</strong><br />{reporte.macrodistrito} · MMI {reporte.numeroRomano} ({reporte.intensidad})<br />{reporte.comentario || 'Sin comentario'}</Popup></CircleMarker>)}
    </MapContainer>
    <LeyendaMapa />
  </div>;
}
