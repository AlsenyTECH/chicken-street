"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGrid, Lock, QrCode, Settings } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useStreetChickenStore } from "@/lib/store";
import { buildFloorPlan } from "@/lib/tables";
import { usePrintJob } from "@/components/caisse/usePrintJob";
import FloorPlanView from "@/components/tables/FloorPlanView";
import TableDetailPanel, { TableSettledResult } from "@/components/tables/TableDetailPanel";
import TableSettledModal from "@/components/tables/TableSettledModal";
import TablesConfig from "@/components/tables/TablesConfig";
import QrCodesTab from "@/components/tables/QrCodesTab";

type Tab = "plan" | "config" | "qr";

export default function TablesPage() {
  return (
    <AdminShell>
      <TablesContent />
    </AdminShell>
  );
}

/** Heure courante rafraîchie toutes les 30 s (durées « depuis » du plan). */
function useNow(intervalMs = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function TablesContent() {
  const { staffRole, isHydrated, orders, tables, currentCashSession } = useStreetChickenStore();
  const { print, printArea } = usePrintJob();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("plan");
  // On mémorise le numéro (et non l'objet) : le détail est recalculé à chaque
  // changement des commandes, il reste donc à jour en temps réel.
  const [selected, setSelected] = useState<number | null>(null);
  const [settled, setSettled] = useState<TableSettledResult | null>(null);

  const plan = useMemo(() => buildFloorPlan(tables, orders), [tables, orders]);
  const selectedTable =
    selected === null
      ? null
      : plan.zones.flatMap((z) => z.tables).find((t) => t.table.table_number === selected) ?? null;

  // Contrôle d'affichage seulement : la vraie protection est la RLS Supabase.
  if (staffRole !== "admin" && staffRole !== "cuisine") {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">
        La salle est réservée aux profils Gérant et Cuisine / Caisse.
      </div>
    );
  }

  if (!isHydrated) {
    return <p className="text-sm text-zinc-500">Chargement…</p>;
  }

  const isAdmin = staffRole === "admin";
  const tabs: { id: Tab; label: string; icon: typeof LayoutGrid }[] = [
    { id: "plan", label: "Plan de salle", icon: LayoutGrid },
    ...(isAdmin ? [{ id: "config" as const, label: "Configuration", icon: Settings }] : []),
    { id: "qr", label: "QR codes", icon: QrCode },
  ];

  return (
    <div className="space-y-5">
      {printArea}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
            <LayoutGrid className="h-7 w-7 text-[#F59E0B]" /> Salle &amp; tables
          </h1>
          {!currentCashSession && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-400">
              <Lock className="h-4 w-4" /> Caisse fermée : l&apos;encaissement des tables est désactivé.{" "}
              <Link href="/admin/caisse" className="font-bold text-amber-300 underline">
                Ouvrir la caisse
              </Link>
            </p>
          )}
        </div>
        <div className="flex gap-1.5 rounded-2xl border border-white/10 bg-[#141416] p-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === id ? "bg-[#F59E0B] text-black" : "text-zinc-300 hover:bg-white/5"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "plan" && <FloorPlanView plan={plan} now={now} onSelect={setSelected} />}
      {tab === "config" && isAdmin && <TablesConfig />}
      {tab === "qr" && <QrCodesTab onPrint={print} />}

      {tab === "plan" && selectedTable && (
        <TableDetailPanel
          key={selectedTable.table.id}
          ft={selectedTable}
          now={now}
          onClose={() => setSelected(null)}
          onSettled={(result) => {
            setSelected(null);
            setSettled(result);
          }}
        />
      )}

      {settled && <TableSettledModal result={settled} onPrint={print} onClose={() => setSettled(null)} />}
    </div>
  );
}
