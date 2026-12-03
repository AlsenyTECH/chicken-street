"use client";

import React, { useEffect, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { STREET_CHICKEN_COORDS } from "@/lib/utils";

interface DakarMapInnerProps {
  lat: number;
  lng: number;
  onChangeCoords: (lat: number, lng: number) => void;
  extraPins?: Array<{
    id: string;
    lat: number;
    lng: number;
    label: string;
    detail?: string;
  }>;
  interactive?: boolean;
  heightClass?: string;
}

function safeCoord(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function MapCenterUpdater({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    if (!container) return;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) {
      map.invalidateSize({ animate: false });
      return;
    }

    const current = map.getCenter();
    if (
      Math.abs(current.lat - lat) < 1e-6 &&
      Math.abs(current.lng - lng) < 1e-6
    ) {
      return;
    }

    const zoom = map.getZoom();
    map.flyTo([lat, lng], Number.isFinite(zoom) ? zoom : 14, {
      duration: 0.6,
    });
  }, [lat, lng, map]);

  return null;
}

function MapClickHandler({
  onSelect,
}: {
  onSelect: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onSelect(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    },
  });
  return null;
}

export default function DakarMapInner({
  lat,
  lng,
  onChangeCoords,
  extraPins = [],
  interactive = true,
  heightClass = "h-64",
}: DakarMapInnerProps) {
  const validLat = safeCoord(lat, STREET_CHICKEN_COORDS.lat);
  const validLng = safeCoord(lng, STREET_CHICKEN_COORDS.lng);

  const restaurantIcon = useMemo(
    () =>
      L.divIcon({
        className: "sc-restau-pin",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#0B0B0C;border:2.5px solid #F59E0B;color:#F59E0B;font-weight:800;font-size:16px;box-shadow:0 8px 20px rgba(0,0,0,0.45);">🍗</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    []
  );

  const clientIcon = useMemo(
    () =>
      L.divIcon({
        className: "sc-client-pin",
        html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:38px;height:38px;"><span style="position:absolute;inset:0;border-radius:9999px;background:rgba(245,158,11,0.35);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span><span style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#F59E0B,#DC2626);border:2.5px solid #FAFAFA;color:white;font-weight:900;font-size:13px;box-shadow:0 6px 18px rgba(220,38,38,0.5);">📍</span></div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 32],
      }),
    []
  );

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/15 ${heightClass}`}
    >
      <MapContainer
        center={[validLat, validLng]}
        zoom={14}
        scrollWheelZoom={true}
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapCenterUpdater lat={validLat} lng={validLng} />
        {interactive && <MapClickHandler onSelect={onChangeCoords} />}

        {/* Restaurant Street Chicken Almadies */}
        <Marker
          position={[
            STREET_CHICKEN_COORDS.lat,
            STREET_CHICKEN_COORDS.lng,
          ]}
          icon={restaurantIcon}
        >
          <Popup>
            <div className="text-xs font-semibold text-zinc-900">
              <strong>Chicken Street Almadies (Départ)</strong>
              <br />
              Route des Almadies, Dakar
            </div>
          </Popup>
        </Marker>

        {/* Client Pin */}
        {extraPins.length === 0 && (
          <Marker
            position={[validLat, validLng]}
            draggable={interactive}
            icon={clientIcon}
            eventHandlers={{
              dragend(e) {
                const pos = e.target.getLatLng();
                onChangeCoords(
                  Number(pos.lat.toFixed(6)),
                  Number(pos.lng.toFixed(6))
                );
              },
            }}
          >
            <Popup>
              <div className="text-xs font-semibold text-zinc-900">
                <strong>Point de livraison sélectionné</strong>
                <br />
                {validLat.toFixed(5)}, {validLng.toFixed(5)}
              </div>
            </Popup>
          </Marker>
        )}

        {/* Multiple pins for Admin Livreur map */}
        {extraPins
          .filter(
            (pin) => Number.isFinite(pin.lat) && Number.isFinite(pin.lng)
          )
          .map((pin) => (
            <Marker
              key={pin.id}
              position={[pin.lat, pin.lng]}
              icon={clientIcon}
              eventHandlers={{
                click: () => onChangeCoords(pin.lat, pin.lng),
              }}
            >
              <Popup>
                <div className="text-xs text-zinc-900">
                  <strong>{pin.label}</strong>
                  {pin.detail && <p className="mt-1">{pin.detail}</p>}
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
}
