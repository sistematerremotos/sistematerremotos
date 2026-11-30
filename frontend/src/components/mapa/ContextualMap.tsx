'use client';

import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { colorPorProfundidad, etiquetaProfundidad, radioMetrosPorMagnitud } from './SeismicMap';

interface ContextualMapProps {
  latitud: number;
  longitud: number;
  location: string;
  magnitude: number;
  magnitudeType: string;
  depthKm: number;
}

// Icono circular personalizado para el epicentro exacto en Leaflet
const createEpicenterIcon = (color: string) => {
  return L.divIcon({
    className: 'custom-epicenter-marker',
    html: `<div style="
      width: 22px;
      height: 22px;
      background-color: ${color};
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 0 10px rgba(0,0,0,0.35);
    "></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
};

export default function ContextualMap({
  latitud,
  longitud,
  location,
  magnitude,
  magnitudeType,
  depthKm,
}: ContextualMapProps) {
  const color = colorPorProfundidad(depthKm);
  const radio = radioMetrosPorMagnitud(magnitude);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white shadow-sm flex flex-col h-[480px] overflow-hidden">
      <div className="border-b border-zinc-200 px-4 py-3 bg-zinc-50 flex items-center justify-between">
        <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
          Mapa Contextual — Epicentro Hipocentral
        </h3>
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase tracking-wider"
          style={{ backgroundColor: color }}
        >
          {etiquetaProfundidad(depthKm).split(' ')[0]}
        </span>
      </div>

      <div className="flex-1 relative">
        <MapContainer
          center={[latitud, longitud]}
          zoom={10}
          className="w-full h-full"
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Escala visual referencial proporcional a la magnitud; no es un radio de daños. */}
          <Circle
            center={[latitud, longitud]}
            radius={radio}
            pathOptions={{
              color: color,
              fillColor: color,
              fillOpacity: 0.25,
              weight: 2,
            }}
          />

          {/* Marcador del punto epicentral */}
          <Marker position={[latitud, longitud]} icon={createEpicenterIcon(color)}>
            <Popup>
              <div className="p-1 min-w-[180px]">
                <strong className="text-zinc-900 font-bold text-sm block">
                  {location}
                </strong>
                <p className="text-xs text-zinc-600 mt-1">
                  Magnitud: <strong>M {magnitude.toFixed(1)} {magnitudeType}</strong>
                </p>
                <p className="text-xs text-zinc-600">
                  Profundidad: <strong>{depthKm.toFixed(1)} km</strong>
                </p>
                <p className="font-mono text-[10px] text-zinc-500 mt-1 border-t border-zinc-100 pt-1">
                  {latitud.toFixed(5)}°, {longitud.toFixed(5)}°
                </p>
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>

      <div className="p-3 bg-white border-t border-zinc-100 text-[11px] text-zinc-500 flex items-center justify-between">
        <span>Datum WGS 84 (EPSG:4326)</span>
        <span>Escala visual referencial: <strong>{(radio / 1000).toFixed(1)} km</strong></span>
      </div>
    </div>
  );
}
