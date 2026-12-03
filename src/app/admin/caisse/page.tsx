"use client";

import React, { useState } from "react";
import { Calculator, Lock } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useStreetChickenStore } from "@/lib/store";
import { CashSession } from "@/types/street-chicken";
import { formatFCFA } from "@/lib/utils";
import PosTerminal from "@/components/caisse/PosTerminal";
import {
  CloseSessionPanel,
  OpenSessionPanel,
  SessionHistory,
} from "@/components/caisse/CashSessionPanels";
import { usePrintJob } from "@/components/caisse/usePrintJob";

export default function CaissePage() {
  return (
    <AdminShell>
      <CaisseContent />
    </AdminShell>
  );
}

function CaisseContent() {
  const { staffRole, currentCashSession, isHydrated } = useStreetChickenStore();
  const { print, printArea } = usePrintJob();
  // Session en cours de clôture : gardée ici car currentCashSession devient
  // null dès la clôture, alors qu'on veut encore afficher le Z final.
  const [closingSession, setClosingSession] = useState<CashSession | null>(null);

  // Contrôle d'affichage seulement : la vraie protection est la RLS Supabase.
  if (staffRole !== "admin" && staffRole !== "cuisine") {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">
        La caisse est réservée aux profils Gérant et Cuisine / Caisse.
      </div>
    );
  }

  if (!isHydrated) {
    return <p className="text-sm text-zinc-500">Chargement…</p>;
  }

  return (
    <div className="space-y-5">
      {printArea}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
            <Calculator className="h-7 w-7 text-[#F59E0B]" /> Caisse comptoir
          </h1>
          {currentCashSession && !closingSession && (
            <p className="text-sm text-zinc-400">
              Caisse ouverte par {currentCashSession.opened_by} · fond{" "}
              {formatFCFA(currentCashSession.opening_cash_fcfa)}
            </p>
          )}
        </div>
        {currentCashSession && !closingSession && (
          <button
            type="button"
            onClick={() => setClosingSession(currentCashSession)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-bold text-red-200 hover:bg-red-500/20"
          >
            <Lock className="h-4 w-4" /> Clôturer (Z de caisse)
          </button>
        )}
      </div>

      {closingSession ? (
        <CloseSessionPanel
          session={closingSession}
          onPrint={print}
          onCancel={() => setClosingSession(null)}
        />
      ) : currentCashSession ? (
        <PosTerminal onPrint={print} />
      ) : (
        <>
          <OpenSessionPanel />
          <SessionHistory onPrint={print} />
        </>
      )}
    </div>
  );
}
