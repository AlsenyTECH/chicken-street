"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import { DAKAR_NEIGHBORHOODS } from "@/lib/demo-data";

const DakarMapInner = dynamic(() => import("./DakarMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center rounded-2xl border border-white/10 bg-[#141417] text-xs text-zinc-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#F59E0B]" />
      Chargement de la carte interactive de Dakar...
    </div>
  ),
});

interface DakarMapProps {
  lat: number;
  lng: number;
  onSelectLocation: (coords: {
    lat: number;
    lng: number;
    neighborhood?: string;
  }) => void;
  heightClass?: string;
}

export default function DakarMap({
  lat,
  lng,
  onSelectLocation,
  heightClass = "h-64",
}: DakarMapProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const handleUseCurrentGps = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError(
        "La géolocalisation n'est pas supportée par votre navigateur. Déplacez le pin manuellement sur la carte."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onSelectLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocating(false);
        setGeoError(
          "Accès GPS refusé ou indisponible. Cliquez sur la carte ou choisissez un quartier ci-dessous."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={locating}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 px-3.5 py-2 text-xs font-bold text-[#F59E0B] transition hover:bg-[#F59E0B] hover:text-black disabled:opacity-50"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Crosshair className="h-3.5 w-3.5" />
          )}
          Utiliser ma position GPS actuelle
        </button>

        <span className="text-[11px] font-mono text-zinc-400">
          Pin : {Number.isFinite(lat) ? lat.toFixed(5) : "14.74560"},{" "}
          {Number.isFinite(lng) ? lng.toFixed(5) : "-17.51420"}
        </span>
      </div>

      {geoError && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {geoError}
        </p>
      )}

      {/* Quick Dakar neighborhoods */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {DAKAR_NEIGHBORHOODS.map((q) => (
          <button
            key={q.name}
            type="button"
            onClick={() =>
              onSelectLocation({
                lat: q.lat,
                lng: q.lng,
                neighborhood: q.name,
              })
            }
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-[#F59E0B] hover:text-white"
          >
            <MapPin className="h-3 w-3 text-[#F59E0B]" />
            {q.name}
          </button>
        ))}
      </div>

      <DakarMapInner
        lat={lat}
        lng={lng}
        heightClass={heightClass}
        onChangeCoords={(newLat, newLng) =>
          onSelectLocation({ lat: newLat, lng: newLng })
        }
      />

      <p className="text-[11px] text-zinc-400">
        Astuce : cliquez n&apos;importe où sur la carte de Dakar ou faites
        glisser le marqueur orange jusqu&apos;à votre porte.
      </p>
    </div>
  );
}
