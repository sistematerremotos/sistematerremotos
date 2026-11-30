'use client';

import { Circle, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import { type LatLngBoundsExpression } from 'leaflet';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export type PublicSismo = {
  id: number;
  occurredAt: string;
  magnitude: number;
  magnitudeType: string;
  depthKm: number;
  latitude: number;
  longitude: number;
  location: string;
  municipality: { id: number; name: string } | null;
  macroDistrict: { id: number; name: string } | null;
  source: string;
  externalId: string | null;
  epicentralDistanceKm: number;
  urbanAreaDistanceKm: number | null;
  urbanAreaName: string | null;
  urbanAreaSource: string | null;
  urbanAreaOfficial: boolean;
};

// Escala cromática oficial según profundidad focal y Manual de Diseño SismoPaz:
// Superficial (0–30 km): Verde Esmeralda (Éxito/Menor confinamiento de energía)
// Intermedia (31–70 km): Naranja (Acento institucional)
// Profunda (> 70 km): Rose 600 / Rojo severo (Uso restringido semántico)
export const colorPorProfundidad = (z: number) => {
  if (z <= 30) return '#059669'; // Emerald 600
  if (z <= 70) return '#EA580C'; // Orange 600
  return '#E11D48';             // Rose 600
};

export const etiquetaProfundidad = (z: number) => {
  if (z <= 30) return 'Superficial (0–30 km)';
  if (z <= 70) return 'Intermedia (31–70 km)';
  return 'Profunda (>70 km)';
};

/* Radio proporcional y realista del área epicentral/ruptura en metros geodésicos:
 * Para sismos locales en La Paz:
 * M 2.0 -> ~300 m
 * M 3.0 -> ~700 m
 * M 4.0 -> ~1,500 m (1.5 km, tamaño de una zona/barrio)
 * M 5.0 -> ~3,500 m (3.5 km, abarca un macrodistrito como Centro o Sur)
 * M 6.0+ -> ~7,000 - 10,000 m (7 a 10 km, radio urbano)
 * Se mantiene en metros físicos en el terreno sin distorsionar la geografía.
 */
export const radioMetrosPorMagnitud = (m: number) => {
  const mc = Math.min(Math.max(m, 1.5), 7.5);
  // Escala exponencial realista con base física:
  return Math.round(200 * Math.pow(1.85, mc - 1.5));
};

/* Conversión de metros a grados aproximados en latitud de La Paz (~ -16.5°) */
const metrosAGradosLat = (m: number) => m / 111000;
const metrosAGradosLng = (m: number, lat: number) => m / (111000 * Math.cos((lat * Math.PI) / 180));

/* Encuadre zonal adaptativo para modo emergencia ante sismo en tiempo real (RF3.02) */
function EncuadreZonal({ evento }: { evento: PublicSismo }) {
  const map = useMap();
  useEffect(() => {
    if (!evento) return;
    const radioMetros = Math.max(radioMetrosPorMagnitud(evento.magnitude), 1500);
    const dLat = metrosAGradosLat(radioMetros * 1.5);
    const dLng = metrosAGradosLng(radioMetros * 1.5, evento.latitude);
    const bounds: LatLngBoundsExpression = [
      [evento.latitude - dLat, evento.longitude - dLng],
      [evento.latitude + dLat, evento.longitude + dLng],
    ];
    map.flyToBounds(bounds, {
      padding: [40, 40],
      maxZoom: 13,
      duration: 1.5,
    });
  }, [map, evento]);
  return null;
}

/* Ajuste inicial del visor a los eventos cargados */
function BoundsInicial({ eventos }: { eventos: PublicSismo[] }) {
  const map = useMap();
  useEffect(() => {
    if (!eventos.length) return;
    map.fitBounds(
      eventos.map((e) => [e.latitude, e.longitude]) as LatLngBoundsExpression,
      { padding: [30, 30], maxZoom: 10 },
    );
  }, [map, eventos]);
  return null;
}

function SismoCircle({ e, esEmergencia }: { e: PublicSismo; esEmergencia?: boolean }) {
  const router = useRouter();
  const radio = radioMetrosPorMagnitud(e.magnitude);
  const color = esEmergencia ? '#E11D48' : colorPorProfundidad(e.depthKm);
  const irAFicha = () => router.push(`/mapa/${e.id}`);

  return (
    <Circle
      center={[e.latitude, e.longitude]}
      radius={radio}
      pathOptions={{
        color: color,
        fillColor: color,
        fillOpacity: esEmergencia ? 0.55 : 0.38,
        weight: esEmergencia ? 3 : 2,
      }}
      eventHandlers={{ click: irAFicha }}
    >
      <Popup>
        <div className="p-1 min-w-[200px]">
          {esEmergencia && (
            <div className="mb-1.5 px-2 py-0.5 rounded bg-rose-600 text-white font-extrabold text-[10px] uppercase tracking-wider text-center animate-pulse">
              🚨 Sismo en Tiempo Real
            </div>
          )}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span
              className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase text-white"
              style={{ backgroundColor: color }}
            >
              M {e.magnitude.toFixed(1)} {e.magnitudeType}
            </span>
            <span className="text-[11px] font-semibold text-zinc-500">
              {e.depthKm.toFixed(0)} km
            </span>
          </div>

          <p className="text-zinc-900 font-bold text-sm leading-tight mb-1">
            {e.location}
          </p>

          <p className="text-zinc-600 text-xs mb-2">
            {etiquetaProfundidad(e.depthKm)}
            {e.macroDistrict ? ` · Macrodistrito ${e.macroDistrict.name}` : ''}
          </p>

          <div className="text-[11px] text-zinc-500 mb-3 space-y-0.5 border-t border-zinc-100 pt-1.5">
            <div>Plaza Murillo: <span className="font-medium text-zinc-700">{e.epicentralDistanceKm} km</span></div>
            <div>Coords: <span className="font-mono text-[10px] text-zinc-700">{e.latitude.toFixed(4)}, {e.longitude.toFixed(4)}</span></div>
          </div>

          <button
            type="button"
            onClick={irAFicha}
            className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-1"
          >
            Ver ficha técnica →
          </button>
        </div>
      </Popup>
    </Circle>
  );
}

function LeyendaMapa() {
  return (
    <div className="absolute left-3 bottom-5 z-[500] bg-white/95 backdrop-blur-sm border border-zinc-200 rounded-lg shadow-md p-3 max-w-[240px]">
      <div className="text-xs font-bold text-zinc-900 uppercase tracking-wider mb-2 border-b border-zinc-100 pb-1">
        Simbología Focal (WGS 84)
      </div>
      <div className="space-y-1.5 text-xs text-zinc-700">
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 border border-white shadow-sm shrink-0" />
          <span>Superficial: <strong>0–30 km</strong></span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-orange-600 border border-white shadow-sm shrink-0" />
          <span>Intermedia: <strong>31–70 km</strong></span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-rose-600 border border-white shadow-sm shrink-0" />
          <span>Profunda: <strong>&gt;70 km</strong></span>
        </div>
      </div>
      <div className="text-[10px] text-zinc-500 mt-2 pt-1.5 border-t border-zinc-100 leading-snug">
        Diámetro circular proporcional a la <strong>magnitud</strong> ($M_w$/$M_l$).
      </div>
    </div>
  );
}

export default function SeismicMap({
  eventos,
  eventoActivo,
}: {
  eventos: PublicSismo[];
  eventoActivo?: PublicSismo | null;
}) {
  // Cuando hay un sismo activo en tiempo real (modo emergencia), el mapa proyecta
  // EXCLUSIVAMENTE el sismo en tiempo real para evitar confusión y transmitir alerta clara e inmediata.
  const eventosProyectados = eventoActivo ? [eventoActivo] : eventos;

  return (
    <div className="relative w-full h-[520px]">
      <MapContainer
        center={[-16.4957, -68.1336]}
        zoom={8}
        className="h-full w-full rounded-lg"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {!eventoActivo && <BoundsInicial eventos={eventosProyectados} />}
        {eventoActivo && <EncuadreZonal evento={eventoActivo} />}
        {eventosProyectados.map((e) => (
          <SismoCircle key={e.id} e={e} esEmergencia={Boolean(eventoActivo && e.id === eventoActivo.id)} />
        ))}
      </MapContainer>
      <LeyendaMapa />
    </div>
  );
}