"use client";

import React, { useState } from "react";
import { BreakdownPart } from "@/lib/analytics";
import { formatFCFA } from "@/lib/utils";

interface BreakdownCardProps<K extends string> {
  title: string;
  subtitle?: string;
  parts: BreakdownPart<K>[];
  colors: Record<K, string>;
  /** Libellé du compteur : "commande(s)" par défaut. */
  countLabel?: (count: number) => string;
  footnote?: string;
}

const defaultCountLabel = (n: number) => `${n} commande${n > 1 ? "s" : ""}`;

/**
 * Répartition d'un tout en quelques parts : une fine barre segmentée (sans
 * texte) au-dessus de la liste qui donne nom, montant et part de chaque
 * segment. Survoler un segment met sa ligne en évidence, et inversement.
 */
export default function BreakdownCard<K extends string>({
  title,
  subtitle,
  parts,
  colors,
  countLabel = defaultCountLabel,
  footnote,
}: BreakdownCardProps<K>) {
  const [active, setActive] = useState<K | null>(null);
  const total = parts.reduce((s, p) => s + p.amountFcfa, 0);

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-[#141416] p-5">
      <header>
        <h2 className="font-[family-name:var(--font-syne)] text-base font-bold text-white">{title}</h2>
        {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
      </header>

      {total === 0 ? (
        <div className="h-2 rounded-full bg-white/5" aria-label="Aucune donnée" />
      ) : (
        // gap-0.5 = 2 px de fond entre les segments : c'est le vide qui les sépare.
        <div className="flex h-2 gap-0.5" role="img" aria-label={parts
          .filter((p) => p.amountFcfa > 0)
          .map((p) => `${p.label} ${Math.round(p.share * 100)} %`)
          .join(", ")}>
          {parts
            .filter((p) => p.amountFcfa > 0) // une part nulle ne dessine rien
            .map((p) => (
              <div
                key={p.key}
                onPointerEnter={() => setActive(p.key)}
                onPointerLeave={() => setActive(null)}
                className="h-full rounded-full transition-opacity"
                style={{
                  flexGrow: p.amountFcfa,
                  flexBasis: 0,
                  backgroundColor: colors[p.key],
                  opacity: active === null || active === p.key ? 1 : 0.35,
                }}
              />
            ))}
        </div>
      )}

      <ul className="space-y-1">
        {parts.map((p) => (
          <li
            key={p.key}
            tabIndex={0}
            onPointerEnter={() => setActive(p.key)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(p.key)}
            onBlur={() => setActive(null)}
            className={`flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm outline-none transition ${
              active === p.key ? "bg-white/5" : ""
            }`}
          >
            {/* La pastille porte la couleur ; le texte reste dans les encres neutres. */}
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: colors[p.key] }}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-zinc-200">{p.label}</span>
              {p.count !== null && (
                <span className="block text-[11px] text-zinc-500">{countLabel(p.count)}</span>
              )}
            </span>
            <span className="text-right tabular-nums">
              <span className="block font-semibold text-white">{formatFCFA(p.amountFcfa)}</span>
              <span className="block text-[11px] text-zinc-500">
                {total === 0 ? "—" : `${Math.round(p.share * 100)} %`}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {footnote && <p className="text-[11px] leading-relaxed text-zinc-500">{footnote}</p>}
    </section>
  );
}
