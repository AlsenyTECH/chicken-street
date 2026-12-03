"use client";

import React from "react";
import { CheckCircle2, Printer } from "lucide-react";
import { formatFCFA, getPaymentMethodLabel } from "@/lib/utils";
import { PrintJob } from "@/components/caisse/usePrintJob";
import { TableSettledResult } from "./TableDetailPanel";

/** Écran affiché après l'encaissement d'une table : monnaie à rendre et addition. */
export default function TableSettledModal({
  result,
  onPrint,
  onClose,
}: {
  result: TableSettledResult;
  onPrint: (job: PrintJob) => void;
  onClose: () => void;
}) {
  const { tableNumber, settlement, dueFcfa, orders } = result;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-emerald-500/30 bg-[#141416] p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h2 className="mt-2 text-xl font-extrabold text-white">Table {tableNumber} encaissée</h2>
        <p className="text-sm text-zinc-400">
          {formatFCFA(dueFcfa)} · {orders.length} commande{orders.length > 1 ? "s" : ""}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          {settlement.recordedPayments
            .map((p) => `${getPaymentMethodLabel(p.method)} ${formatFCFA(p.amount_fcfa)}`)
            .join(" · ")}
        </p>
        {settlement.changeFcfa > 0 && (
          <p className="mt-4 rounded-2xl bg-emerald-500/15 py-3 text-2xl font-black text-emerald-300">
            Rendre {formatFCFA(settlement.changeFcfa)}
          </p>
        )}
        <button
          type="button"
          onClick={() => onPrint({ kind: "table", tableNumber, orders, settlement })}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 text-sm font-bold text-zinc-200 hover:border-white/30"
        >
          <Printer className="h-4 w-4" /> Imprimer l&apos;addition
        </button>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-extrabold text-black"
        >
          Retour au plan de salle
        </button>
      </div>
    </div>
  );
}
