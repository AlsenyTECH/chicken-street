"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Calculator, Lock } from "lucide-react";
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
import { parseTableParam } from "@/lib/tables";

export default function CaissePage() {
  return (
    <AdminShell>
      {/* Next 16 : useSearchParams (lecture de ?table=N) exige une frontière
          Suspense, sinon le build échoue sur cette page prérendue. */}
      <Suspense fallback={<p className="text-sm text-zinc-500">Chargement…</p>}>
        <CaisseContent />
      </Suspense>
    </AdminShell>
  );
}

function CaisseContent() {
  const { staffRole, currentCashSession, isHydrated } = useStreetChickenStore();
  const { print, printArea } = usePrintJob();
  // ?table=N : arrivée depuis le plan de salle (« Ajouter des articles »)
  const tableFromUrl = parseTableParam(useSearchParams().get("table"));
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
        <>
          {tableFromUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-100">
              <span>
                Ajout d&apos;articles sur la <strong>table {tableFromUrl}</strong> (sur place)
              </span>
              <Link href="/admin/tables" className="inline-flex items-center gap-1 text-xs font-bold underline">
                <ArrowLeft className="h-3.5 w-3.5" /> Plan de salle
              </Link>
            </div>
          )}
          {/* key : un autre numéro de table remonte le terminal avec un ticket neuf */}
          <PosTerminal
            key={tableFromUrl ?? "comptoir"}
            onPrint={print}
            initialTableNumber={tableFromUrl}
          />
        </>
      ) : (
        <>
          <OpenSessionPanel />
          <SessionHistory onPrint={print} />
        </>
      )}
    </div>
  );
}
