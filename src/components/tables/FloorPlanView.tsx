"use client";

import React from "react";
import { Clock, Users } from "lucide-react";
import { FloorPlan, FloorTable, formatElapsed, getElapsedMinutes, OFF_PLAN_ZONE } from "@/lib/tables";
import { formatFCFA } from "@/lib/utils";
import { TABLE_STATUS_META, TABLE_STATUS_ORDER } from "./tableStatus";

/** Compteurs en tête + légende + plan groupé par zone. Affichage seulement. */
export default function FloorPlanView({
  plan,
  now,
  onSelect,
}: {
  plan: FloorPlan;
  /** Heure courante (ms), rafraîchie par la page pour les durées. */
  now: number;
  onSelect: (tableNumber: number) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {TABLE_STATUS_ORDER.map((s) => {
          const meta = TABLE_STATUS_META[s];
          return (
            <div key={s} className="rounded-2xl border border-white/10 bg-[#141416] p-3.5">
              <p className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
                <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} /> {meta.label}
              </p>
              <p className={`mt-1 text-3xl font-black ${meta.text}`}>{plan.counts[s]}</p>
            </div>
          );
        })}
      </div>

      {plan.zones.length === 0 && (
        <p className="rounded-2xl border border-white/10 bg-[#141416] p-6 text-center text-sm text-zinc-400">
          Aucune table active. Ajoutez des tables dans l&apos;onglet Configuration.
        </p>
      )}

      {plan.zones.map((zone) => (
        <section key={zone.zone}>
          <h2 className="mb-2.5 flex items-baseline gap-2 font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
            {zone.zone}
            <span className="text-xs font-semibold text-zinc-500">
              {zone.zone === OFF_PLAN_ZONE
                ? "commandes sur une table absente du plan"
                : `${zone.tables.length} table${zone.tables.length > 1 ? "s" : ""}`}
            </span>
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {zone.tables.map((ft) => (
              <TableCard key={ft.table.id} ft={ft} now={now} onClick={() => onSelect(ft.table.table_number)} />
            ))}
          </div>
        </section>
      ))}

      <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-2xl border border-white/10 bg-[#141416] px-4 py-3 text-xs text-zinc-400">
        <span className="font-bold text-zinc-300">Légende :</span>
        <span>
          <Dot status="free" /> Libre : aucune commande en cours
        </span>
        <span>
          <Dot status="occupied" /> Occupée : commande en cuisine
        </span>
        <span>
          <Dot status="ready" /> Prête à servir : un plat attend en cuisine
        </span>
        <span>
          <Dot status="billing" /> À encaisser : tout est servi, reste à payer
        </span>
      </div>
    </div>
  );
}

function Dot({ status }: { status: keyof typeof TABLE_STATUS_META }) {
  return <span className={`mr-1 inline-block h-2 w-2 rounded-full ${TABLE_STATUS_META[status].dot}`} />;
}

function TableCard({ ft, now, onClick }: { ft: FloorTable; now: number; onClick: () => void }) {
  const meta = TABLE_STATUS_META[ft.status];
  const count = ft.openOrders.length;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-32 flex-col justify-between rounded-2xl border p-3 text-left transition active:scale-[0.98] ${meta.card}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-syne)] text-2xl font-black leading-none text-white">
            {ft.table.table_number}
          </p>
          {ft.table.label !== `Table ${ft.table.table_number}` && (
            <p className="mt-0.5 truncate text-[11px] text-zinc-400">{ft.table.label}</p>
          )}
        </div>
        {ft.table.capacity > 0 && (
          <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-500">
            <Users className="h-3 w-3" /> {ft.table.capacity}
          </span>
        )}
      </div>

      <p className={`mt-2 flex items-center gap-1.5 text-xs font-bold ${meta.text}`}>
        <span className={`h-2 w-2 rounded-full ${meta.dot}`} /> {meta.label}
      </p>

      {count > 0 ? (
        <div className="mt-1.5 space-y-0.5 text-[11px] text-zinc-300">
          <p className="text-sm font-extrabold text-white">
            {ft.dueFcfa > 0 ? formatFCFA(ft.dueFcfa) : "Réglée"}
          </p>
          <p className="flex items-center justify-between gap-1 text-zinc-400">
            <span>
              {count} commande{count > 1 ? "s" : ""}
            </span>
            {ft.firstOrderAt && (
              <span className="inline-flex items-center gap-0.5">
                <Clock className="h-3 w-3" /> {formatElapsed(getElapsedMinutes(ft.firstOrderAt, now))}
              </span>
            )}
          </p>
        </div>
      ) : (
        <p className="mt-1.5 text-[11px] text-zinc-500">Disponible</p>
      )}
    </button>
  );
}
