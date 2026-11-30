'use client';

import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import type { LatLngBoundsExpression } from 'leaflet';

export type PublicSismo = { id: number; occurredAt: string; magnitude: number; magnitudeType: string; depthKm: number; latitude: number; longitude: number; location: string; country: string; department: string | null; province: string | null; municipality: { id: number; name: string } | null; macroDistrict: { id: number; name: string } | null; source: string; externalId: string | null; epicentralDistanceKm: number; urbanAreaDistanceKm: number | null; urbanAreaName: string | null; urbanAreaSource: string | null; urbanAreaOfficial: boolean };
export type ReporteValidado = { idReporte: number; fechaReporte: string; latitud: number; longitud: number; macrodistrito: string; grado: number; numeroRomano: string; intensidad: string; comentario?: string };

export const colorPorProfundidad = (profundidadKm: number) => {
  if (profundidadKm <= 30) return '#059669';
  if (profundidadKm <= 70) return '#ea580c';
  return '#e11d48';
};

export const etiquetaProfundidad = (profundidadKm: number) => {
  if (profundidadKm <= 30) return 'Superficial (0–30 km)';
  if (profundidadKm <= 70) return 'Intermedia (31–70 km)';
  return 'Profunda (>70 km)';
};

export const radioMetrosPorMagnitud = (magnitud: number) => {
  const valorAcotado = Math.min(Math.max(magnitud, 1.5), 7.5);
  return Math.round(200 * Math.pow(1.85, valorAcotado - 1.5));
};

function Bounds({ eventos }: { eventos: PublicSismo[] }) {
  const map = useMap();
  if (eventos.length) map.fitBounds(eventos.map((e) => [e.latitude, e.longitude]) as LatLngBoundsExpression, { padding: [24, 24], maxZoom: 10 });
  return null;
}

const color = (m: number) => m >= 5 ? '#e11d48' : m >= 4 ? '#f97316' : m >= 3 ? '#eab308' : '#10b981';

export default function SeismicMap({ eventos, reportes = [], onSelect }: { eventos: PublicSismo[]; reportes?: ReporteValidado[]; onSelect: (e: PublicSismo) => void }) {
  return <MapContainer center={[-16.4957, -68.1336]} zoom={7} className="h-[520px] w-full" scrollWheelZoom>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Bounds eventos={eventos} />
    {eventos.map((e) => <CircleMarker key={e.id} center={[e.latitude, e.longitude]} radius={Math.max(7, e.magnitude * 2.5)} pathOptions={{ color: '#fff', weight: 2, fillColor: color(e.magnitude), fillOpacity: .85 }} eventHandlers={{ click: () => onSelect(e) }}><Popup><strong>{e.location}</strong><br />M {e.magnitude.toFixed(1)} {e.magnitudeType} · {e.depthKm.toFixed(1)} km<br /><button className="mt-2 font-semibold text-orange-700" onClick={() => onSelect(e)}>Ver ficha técnica</button></Popup></CircleMarker>)}
    {reportes.map((r) => <CircleMarker key={`reporte-${r.idReporte}`} center={[r.latitud, r.longitud]} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: .9 }}><Popup><strong>Reporte ciudadano validado</strong><br />{r.macrodistrito} · MMI {r.numeroRomano} ({r.intensidad})<br />{r.comentario || 'Sin comentario'}</Popup></CircleMarker>)}
  </MapContainer>;
}
