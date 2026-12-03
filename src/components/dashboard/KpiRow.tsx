"use client";

import React from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { KpiSummary } from "@/lib/analytics";
import { formatFCFA } from "@/lib/utils";
import { DELTA_DOWN, DELTA_UP } from "./chartColors";

const percentFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/**
 * Évolution vs période précédente. La couleur n'est jamais seule :
 * flèche + signe + texte disent aussi le sens.
 */
function Evolution({ value, previousLabel }: { value: number | null; previousLabel: string }) {
  if (value === null) {
    return (
      <p className="flex items-center gap-1 text-xs text-zinc-500">
        <Minus className="h-3.5 w-3.5" /> — <span>(rien sur la période précédente)</span>
      </p>
    );
  }
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
  const color = value > 0 ? DELTA_UP : value < 0 ? DELTA_DOWN : undefined;
  return (
    <p className="flex flex-wrap items-center gap-1 text-xs text-zinc-400">
      <span className="inline-flex items-center gap-1 font-bold" style={{ color }}>
        <Icon className="h-3.5 w-3.5" />
        {percentFormatter.format(value)} %
      </span>
      <span>vs {previousLabel}</span>
    </p>
  );
}

function Tile({
  label,
  value,
  children,
  hero = false,
}: {
  label: string;
  value: string;
  children?: React.ReactNode;
  hero?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-1.5 rounded-3xl border border-white/10 bg-[#141416] p-5 ${
        hero ? "sm:col-span-2" : ""
      }`}
    >
      <p className="text-xs font-semibold text-zinc-400">{label}</p>
      {/* Chiffre dans la police d'interface (pas la police de titre), sans tabular-nums. */}
      <p
        className={`font-bold leading-tight text-white ${
          hero ? "text-4xl sm:text-5xl" : "text-2xl"
        }`}
      >
        {value}
      </p>
      {children}
    </div>
  );
}

interface KpiRowProps {
  kpis: KpiSummary;
  revenueEvolution: number | null;
  orderCountEvolution: number | null;
  averageBasketEvolution: number | null;
  previousLabel: string;
}

export default function KpiRow({
  kpis,
  revenueEvolution,
  orderCountEvolution,
  averageBasketEvolution,
  previousLabel,
}: KpiRowProps) {
  const collectedShare =
    kpis.revenueFcfa === 0 ? null : Math.round((kpis.collectedFcfa / kpis.revenueFcfa) * 100);

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Tile label="Chiffre d'affaires" value={formatFCFA(kpis.revenueFcfa)} hero>
        <Evolution value={revenueEvolution} previousLabel={previousLabel} />
        <p className="text-xs text-zinc-500">Commandes non annulées, frais de livraison inclus.</p>
      </Tile>
      <Tile label="Commandes" value={kpis.orderCount.toLocaleString("fr-FR")}>
        <Evolution value={orderCountEvolution} previousLabel={previousLabel} />
      </Tile>
      <Tile label="Panier moyen" value={formatFCFA(kpis.averageBasketFcfa)}>
        <Evolution value={averageBasketEvolution} previousLabel={previousLabel} />
      </Tile>
      <Tile label="Encaissé" value={formatFCFA(kpis.collectedFcfa)}>
        <p className="text-xs text-zinc-400">
          {collectedShare === null ? "—" : `${collectedShare} % du chiffre d'affaires`}
        </p>
      </Tile>
      <Tile
        label="Annulations"
        value={kpis.cancelledCount.toLocaleString("fr-FR")}
      >
        <p className="text-xs text-zinc-400">{formatFCFA(kpis.cancelledFcfa)} annulés</p>
      </Tile>
    </div>
  );
}
