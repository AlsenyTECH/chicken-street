"use client";

import React, { useState } from "react";
import { HourSlot, niceAxisMax } from "@/lib/analytics";
import { formatFCFA } from "@/lib/utils";
import { ACCENT, BASELINE, GRID, MUTED } from "./chartColors";

type Metric = "orders" | "revenueFcfa";

const PLOT_HEIGHT = 160; // px, zone des colonnes seule (l'axe X est en dessous)

/** Graduation courte : 25 000 -> "25 k". */
function formatTick(value: number, metric: Metric): string {
  if (metric === "orders") return value.toLocaleString("fr-FR");
  return value >= 1000 ? `${(value / 1000).toLocaleString("fr-FR")} k` : String(value);
}

function formatValue(value: number, metric: Metric): string {
  return metric === "orders"
    ? `${value} commande${value > 1 ? "s" : ""}`
    : formatFCFA(value);
}

/** Libellé posé au-dessus du premier créneau de chaque plage de pointe. */
const BAND_LABELS: Record<number, string> = { 12: "Midi", 20: "Soirée" };

/**
 * Affluence par heure : colonnes faites main en CSS (flex), sans bibliothèque.
 * Les heures de pointe sont en couleur d'accent sur un fond légèrement teinté,
 * les autres heures en gris : c'est une mise en avant, pas deux séries.
 */
export default function HourlyChart({ slots }: { slots: HourSlot[] }) {
  const [metric, setMetric] = useState<Metric>("orders");
  const [hovered, setHovered] = useState<number | null>(null); // index dans slots

  const values = slots.map((s) => s[metric]);
  const maxValue = Math.max(0, ...values);
  const axisMax = niceAxisMax(maxValue);
  const ticks = [axisMax, axisMax / 2, 0].filter(
    (t) => metric === "revenueFcfa" || Number.isInteger(t)
  );
  // Seul le créneau le plus haut reçoit une étiquette directe.
  const peakIndex = maxValue > 0 ? values.indexOf(maxValue) : -1;
  const hoveredSlot = hovered === null ? null : slots[hovered];

  return (
    <section className="rounded-3xl border border-white/10 bg-[#141416] p-5">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-syne)] text-base font-bold text-white">
            Affluence par heure
          </h2>
          <p className="text-xs text-zinc-500">
            Heure de Dakar, à la création de la commande (annulées exclues).
          </p>
        </div>
        <div className="flex gap-1 rounded-xl border border-white/10 p-1" role="radiogroup" aria-label="Mesure">
          {(
            [
              ["orders", "Commandes"],
              ["revenueFcfa", "Chiffre d'affaires"],
            ] as [Metric, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={metric === m}
              onClick={() => setMetric(m)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                metric === m ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex gap-2">
        {/* Graduations de l'axe Y */}
        <div className="relative w-9 shrink-0 text-right text-[10px] tabular-nums text-zinc-500" style={{ height: PLOT_HEIGHT, marginTop: 18 }}>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(1 - t / axisMax) * 100}%` }}
            >
              {formatTick(t, metric)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Bandeau des plages de pointe (18 px au-dessus de la zone de tracé) */}
          <div className="flex h-[18px]">
            {slots.map((s) => (
              <div key={s.hour} className="relative flex-1">
                {BAND_LABELS[s.hour] && (
                  <span className="absolute left-0.5 top-0 whitespace-nowrap text-[10px] font-semibold text-zinc-400">
                    {BAND_LABELS[s.hour]}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="relative" style={{ height: PLOT_HEIGHT }}>
            {/* Quadrillage : traits fins et pleins, ligne de base un ton plus clair */}
            {ticks.map((t) => (
              <div
                key={t}
                className="pointer-events-none absolute inset-x-0 h-px"
                style={{ top: `${(1 - t / axisMax) * 100}%`, backgroundColor: t === 0 ? BASELINE : GRID }}
              />
            ))}

            <div className="absolute inset-0 flex">
              {slots.map((s, i) => {
                const value = values[i];
                const heightPct = (value / axisMax) * 100;
                return (
                  // Toute la hauteur du créneau sert de zone de survol, pas seulement la colonne.
                  <div
                    key={s.hour}
                    tabIndex={0}
                    aria-label={`${s.label} : ${s.orders} commandes, ${formatFCFA(s.revenueFcfa)}`}
                    onPointerEnter={() => setHovered(i)}
                    onPointerLeave={() => setHovered(null)}
                    onFocus={() => setHovered(i)}
                    onBlur={() => setHovered(null)}
                    className="relative flex flex-1 items-end justify-center px-px outline-none focus-visible:bg-white/10"
                    style={{ backgroundColor: s.isPeak ? "rgba(245, 158, 11, 0.06)" : undefined }}
                  >
                    {value > 0 && (
                      <div
                        className="w-full max-w-[24px] rounded-t-[4px] transition-[filter]"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: s.isPeak ? ACCENT : MUTED,
                          filter: hovered === i ? "brightness(1.25)" : undefined,
                        }}
                      />
                    )}
                    {i === peakIndex && (
                      <span
                        className="pointer-events-none absolute whitespace-nowrap text-[10px] font-bold text-white"
                        style={{ bottom: `calc(${heightPct}% + 2px)` }}
                      >
                        {formatTick(value, metric)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {hoveredSlot && hovered !== null && (
              <div
                className="pointer-events-none absolute top-1 z-10 w-max rounded-xl border border-white/10 bg-[#0B0B0C] px-3 py-2 text-xs shadow-xl"
                style={{
                  left: `${((hovered + 0.5) / slots.length) * 100}%`,
                  // Aux bords, on aligne l'infobulle pour qu'elle ne déborde pas de la carte.
                  transform:
                    hovered < 4 ? "translateX(-10%)" : hovered > 19 ? "translateX(-90%)" : "translateX(-50%)",
                }}
              >
                <p className="font-bold text-white">{formatValue(hoveredSlot.orders, "orders")}</p>
                <p className="font-bold text-white">{formatFCFA(hoveredSlot.revenueFcfa)}</p>
                <p className="text-zinc-400">
                  {hoveredSlot.label} – {String((hoveredSlot.hour + 1) % 24).padStart(2, "0")}h
                  {hoveredSlot.isPeak ? " · heure de pointe" : ""}
                </p>
              </div>
            )}
          </div>

          {/* Axe X : une heure sur deux, pour rester lisible sur mobile */}
          <div className="mt-1 flex">
            {slots.map((s, i) => (
              <span key={s.hour} className="flex-1 text-center text-[10px] tabular-nums text-zinc-500">
                {i % 2 === 0 ? s.label : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: ACCENT }} aria-hidden />
          Heures de pointe (12h–14h, 20h–01h)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: MUTED }} aria-hidden />
          Autres heures
        </span>
      </div>

      {/* Vue tableau : chaque valeur reste lisible sans survol */}
      <details className="mt-3 text-xs text-zinc-400">
        <summary className="cursor-pointer select-none font-semibold hover:text-white">
          Voir le tableau
        </summary>
        <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-white/10">
          <table className="w-full text-left tabular-nums">
            <thead className="sticky top-0 bg-[#141416] text-zinc-500">
              <tr>
                <th className="px-3 py-1.5 font-semibold">Créneau</th>
                <th className="px-3 py-1.5 text-right font-semibold">Commandes</th>
                <th className="px-3 py-1.5 text-right font-semibold">Chiffre d&apos;affaires</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => (
                <tr key={s.hour} className="border-t border-white/5">
                  <td className="px-3 py-1.5 text-zinc-300">
                    {s.label}
                    {s.isPeak ? " · pointe" : ""}
                  </td>
                  <td className="px-3 py-1.5 text-right text-white">{s.orders}</td>
                  <td className="px-3 py-1.5 text-right text-white">{formatFCFA(s.revenueFcfa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
