"use client";

import React, { useState } from "react";
import { TopProduct, TopProductSort } from "@/lib/analytics";
import { formatFCFA } from "@/lib/utils";
import { ACCENT } from "./chartColors";

interface TopProductsChartProps {
  byQuantity: TopProduct[];
  byRevenue: TopProduct[];
}

/**
 * Top 10 des plats en barres horizontales classées, une seule couleur.
 * Quantité et CA n'ont pas la même échelle : on n'en trace qu'un à la fois
 * (bascule), l'autre reste écrit en petit sur la ligne.
 */
export default function TopProductsChart({ byQuantity, byRevenue }: TopProductsChartProps) {
  const [sortBy, setSortBy] = useState<TopProductSort>("quantity");
  const rows = sortBy === "quantity" ? byQuantity : byRevenue;
  const measure = (p: TopProduct) => (sortBy === "quantity" ? p.quantity : p.revenueFcfa);
  const max = Math.max(0, ...rows.map(measure));

  return (
    <section className="rounded-3xl border border-white/10 bg-[#141416] p-5">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-syne)] text-base font-bold text-white">
            Top 10 des plats
          </h2>
          <p className="text-xs text-zinc-500">
            CA des lignes : quantité × prix unitaire, avant remise et hors livraison.
          </p>
        </div>
        <div className="flex gap-1 rounded-xl border border-white/10 p-1" role="radiogroup" aria-label="Classement">
          {(
            [
              ["quantity", "Quantité"],
              ["revenue", "Chiffre d'affaires"],
            ] as [TopProductSort, string][]
          ).map(([s, label]) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={sortBy === s}
              onClick={() => setSortBy(s)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                sortBy === s ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">Aucun plat vendu sur la période.</p>
      ) : (
        <ol className="space-y-1">
          {rows.map((p, i) => {
            const value = measure(p);
            return (
              <li
                key={p.name}
                tabIndex={0}
                className="grid grid-cols-[1.25rem_minmax(0,9rem)_1fr] items-center gap-3 rounded-xl px-2 py-1.5 outline-none transition hover:bg-white/5 focus-visible:bg-white/10 sm:grid-cols-[1.5rem_minmax(0,12rem)_1fr]"
              >
                <span className="text-xs tabular-nums text-zinc-500">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-zinc-200" title={p.name}>
                    {p.name}
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    {sortBy === "quantity" ? formatFCFA(p.revenueFcfa) : `${p.quantity} vendu${p.quantity > 1 ? "s" : ""}`}
                  </span>
                </span>
                {/* Barre + valeur au bout ; la barre ne prend que la place restante */}
                <span className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <span
                      className="block h-3 rounded-r-[4px]"
                      style={{
                        width: max === 0 ? 0 : `${(value / max) * 100}%`,
                        minWidth: value > 0 ? 2 : 0,
                        backgroundColor: ACCENT,
                      }}
                    />
                  </span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-white">
                    {sortBy === "quantity" ? `${value} ×` : formatFCFA(value)}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
