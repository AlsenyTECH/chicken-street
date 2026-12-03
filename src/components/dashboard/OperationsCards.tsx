"use client";

import React from "react";
import { Bike, ChefHat, Clock3, PackageSearch } from "lucide-react";
import { DurationStat } from "@/lib/analytics";

function DurationTile({
  icon: Icon,
  label,
  stat,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  stat: DurationStat;
  hint: string;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-[#141416] p-5">
      <p className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
        <Icon className="h-4 w-4 text-[#F59E0B]" /> {label}
      </p>
      {stat.averageMinutes === null ? (
        <>
          <p className="mt-1.5 text-2xl font-bold text-zinc-500">—</p>
          <p className="text-xs text-zinc-500">Aucune commande mesurable sur la période.</p>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-2xl font-bold text-white">
            {Math.round(stat.averageMinutes)} min
          </p>
          <p className="text-xs text-zinc-400">
            sur {stat.samples} commande{stat.samples > 1 ? "s" : ""}
          </p>
        </>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">{hint}</p>
    </div>
  );
}

interface OperationsCardsProps {
  prepTime: DurationStat;
  deliveryTime: DurationStat;
}

/** Temps moyens (préparation, livraison) et emplacement de la marge brute. */
export default function OperationsCards({ prepTime, deliveryTime }: OperationsCardsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
      <DurationTile
        icon={ChefHat}
        label="Temps moyen de préparation"
        stat={prepTime}
        hint="De la prise de commande au passage « Prête » sur l'écran cuisine."
      />
      <DurationTile
        icon={Bike}
        label="Temps moyen de livraison"
        stat={deliveryTime}
        hint="Du passage « Prête » à la remise au client, livraisons uniquement."
      />
      {/* Pas de faux chiffre : la marge exige le coût matière de chaque plat. */}
      <div className="rounded-3xl border border-dashed border-white/15 bg-[#141416]/60 p-5">
        <p className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
          <PackageSearch className="h-4 w-4 text-zinc-500" /> Marge brute estimée
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-zinc-300">
          <Clock3 className="h-4 w-4 text-zinc-500" /> Bientôt disponible
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
          Elle sera calculée à partir des fiches techniques (coût matière par plat) du module
          Stocks, prévu au Lot 2.
        </p>
      </div>
    </div>
  );
}
