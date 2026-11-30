'use client';

import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet';

export type PuntoEvacuacion = { idPunto: number; nombre: string; direccion: string | null; descripcion?: string | null; latitud: number; longitud: number; capacidad: number | null; macrodistrito: string; idMacrodistrito?: number; estado: string; activo?: boolean };

const icono = (seleccionado = false) => L.divIcon({
  className: '',
  html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${seleccionado ? '#f97316' : '#2786c5'};border:3px solid white;box-shadow:0 2px 6px #0006"><span style="display:block;width:7px;height:7px;border-radius:50%;background:white;margin:7px;transform:rotate(45deg)"></span></div>`,
  iconSize: [26, 32], iconAnchor: [13, 30], popupAnchor: [0, -28],
});

function Selector({ onPick }: { onPick?: (latitud: number, longitud: number) => void }) {
  useMapEvents({ click: (evento) => onPick?.(Number(evento.latlng.lat.toFixed(6)), Number(evento.latlng.lng.toFixed(6))) });
  return null;
}

export default function EvacuationMap({ puntos = [], seleccion, onPick, altura = 'h-[425px]' }: { puntos?: PuntoEvacuacion[]; seleccion?: { latitud: number; longitud: number } | null; onPick?: (latitud: number, longitud: number) => void; altura?: string }) {
  return <MapContainer center={[-16.505, -68.125]} zoom={13} className={`${altura} w-full rounded-lg`} scrollWheelZoom>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Selector onPick={onPick} />
    {puntos.map((punto) => <Marker key={punto.idPunto} position={[punto.latitud, punto.longitud]} icon={icono()}><Popup><strong>{punto.nombre}</strong><br />{punto.direccion || punto.macrodistrito}</Popup></Marker>)}
    {seleccion && <Marker position={[seleccion.latitud, seleccion.longitud]} icon={icono(true)}><Popup>Ubicación seleccionada</Popup></Marker>}
  </MapContainer>;
}
