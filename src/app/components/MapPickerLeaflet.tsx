"use client";

import { useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// ปรับไอคอน default ของ Leaflet ให้แสดงบน Next.js
// @ts-ignore
delete (L.Icon.Default as any).prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function parseNominatimAddress(address: any) {
  const a = address || {};
  const line = [a.house_number, a.road].filter(Boolean).join(" ");
  const district = a.suburb || a.city_district || a.district || a.county || "";
  const province = a.state || a.province || a.region || "";
  const postal = a.postcode || "";
  return { address: line, district, province, postalCode: postal };
}

async function reverseNominatim(lat: number, lng: number) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=th`;
  const res = await fetch(url);
  const data = await res.json();
  const parsed = parseNominatimAddress(data.address);
  return { ...parsed, lat, lng, placeId: `nominatim:${data.place_id}` };
}

function ClickHandler({
  onPick,
  setPos,
}: {
  onPick: (v: any) => void;
  setPos: (p: any) => void;
}) {
  useMapEvents({
    click: async (e) => {
      const { lat, lng } = e.latlng;
      setPos({ lat, lng });
      const picked = await reverseNominatim(lat, lng);
      onPick(picked);
    },
  });
  return null;
}

export default function MapPicker({
  initial,
  onPick,
}: {
  initial?: { lat: number; lng: number };
  onPick: (v: any) => void;
}) {
  const center = initial || { lat: 13.7563, lng: 100.5018 }; // Bangkok
  const [pos, setPos] = useState(center);

  return (
    <MapContainer
      center={center}
      zoom={13}
      style={{ height: 360, width: "100%" }}
      scrollWheelZoom={true}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />
      <Marker position={pos} />
      <ClickHandler onPick={onPick} setPos={setPos} />
    </MapContainer>
  );
}
