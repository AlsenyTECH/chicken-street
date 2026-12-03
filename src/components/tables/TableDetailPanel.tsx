"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Clock, CreditCard, Lock, Plus, X } from "lucide-react";
import { Order, OrderPayment } from "@/types/street-chicken";
import { CaisseError, useStreetChickenStore } from "@/lib/store";
import { KITCHEN_NOTE_PREFIX, PaymentSettlement } from "@/lib/caisse";
import { FloorTable, formatElapsed, getElapsedMinutes, getUnpaidOrders } from "@/lib/tables";
import { formatFCFA, getOrderStatusLabel } from "@/lib/utils";
import PaymentModal from "@/components/caisse/PaymentModal";
import { TABLE_STATUS_META } from "./tableStatus";

export interface TableSettledResult {
  tableNumber: number;
  settlement: PaymentSettlement;
  dueFcfa: number;
  orders: Order[];
}

/**
 * Panneau latéral d'une table : commandes ouvertes et actions de salle.
 * `ft` est recalculé par la page à chaque changement des commandes : le
 * panneau reste donc à jour en temps réel (KDS, autre onglet, Supabase).
 */
export default function TableDetailPanel({
  ft,
  now,
  onClose,
  onSettled,
}: {
  ft: FloorTable;
  now: number;
  onClose: () => void;
  onSettled: (result: TableSettledResult) => void;
}) {
  const { updateOrderStatus, settleTableBill, currentCashSession } = useStreetChickenStore();
  const [servingId, setServingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Montant affiché dans la fenêtre de paiement, figé à son ouverture
  const [payingDue, setPayingDue] = useState<number | null>(null);

  const n = ft.table.table_number;
  const meta = TABLE_STATUS_META[ft.status];
  // Le critère est « reste-t-il une commande impayée », pas « le dû est-il > 0 » :
  // un repas offert (remise 100 %) doit pouvoir être clôturé, sinon sa table
  // resterait « À encaisser » pour toujours.
  const canSettle = currentCashSession !== null && getUnpaidOrders(ft.openOrders).length > 0;

  const markServed = async (orderId: string) => {
    setServingId(orderId);
    setError(null);
    try {
      await updateOrderStatus(orderId, "completed");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Mise à jour impossible, réessayez.");
    } finally {
      setServingId(null);
    }
  };

  const confirmPayment = async (tendered: OrderPayment[]): Promise<string | null> => {
    // Une commande a pu arriver (ou être réglée) pendant la saisie du paiement
    if (payingDue !== ft.dueFcfa) {
      return `L'addition a changé : ${formatFCFA(ft.dueFcfa)} à encaisser. Fermez et relancez l'encaissement.`;
    }
    try {
      const result = await settleTableBill(n, tendered);
      setPayingDue(null);
      onSettled({ tableNumber: n, ...result });
      return null;
    } catch (e) {
      return e instanceof CaisseError ? e.message : "Erreur inattendue, réessayez.";
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#0B0B0C]"
        // Empêche le clic dans le panneau de remonter jusqu'au fond (qui ferme)
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div>
            <h2 className="font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white">
              {ft.table.label}
            </h2>
            <p className="text-xs text-zinc-400">
              {ft.table.zone}
              {ft.table.capacity > 0 && ` · ${ft.table.capacity} couverts`}
            </p>
            <p className={`mt-1.5 flex items-center gap-1.5 text-sm font-bold ${meta.text}`}>
              <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} /> {meta.label}
              {ft.firstOrderAt && (
                <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-zinc-400">
                  <Clock className="h-3.5 w-3.5" /> depuis {formatElapsed(getElapsedMinutes(ft.firstOrderAt, now))}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/5 p-2 text-zinc-300 hover:bg-white/10"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {ft.openOrders.length === 0 && (
            <p className="py-10 text-center text-sm text-zinc-500">Aucune commande en cours sur cette table.</p>
          )}

          {ft.openOrders.map((o) => (
            <article key={o.id} className="rounded-2xl border border-white/10 bg-[#141416] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-white">
                  {o.order_number}
                  <span className="ml-2 text-xs font-medium text-zinc-500">
                    {new Date(o.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    {o.source === "pos" ? " · caisse" : " · QR / site"}
                  </span>
                </p>
                <div className="flex gap-1.5 text-[11px] font-bold">
                  <span
                    className={`rounded-lg px-2 py-0.5 ${
                      o.order_status === "ready" ? "bg-sky-500/20 text-sky-200" : "bg-white/10 text-zinc-300"
                    }`}
                  >
                    {getOrderStatusLabel(o.order_status)}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 ${
                      o.payment_status === "paid" ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"
                    }`}
                  >
                    {o.payment_status === "paid" ? "Payée" : "Non payée"}
                  </span>
                </div>
              </div>

              <ul className="mt-2 space-y-1 text-sm">
                {o.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-2">
                    <span className="min-w-0 text-zinc-200">
                      {it.quantity} x {it.product_name}
                      {it.selected_options.length > 0 && (
                        <span className="block text-xs text-zinc-500">
                          {it.selected_options
                            .map((opt) =>
                              opt.startsWith(KITCHEN_NOTE_PREFIX) ? `📝 ${opt.slice(KITCHEN_NOTE_PREFIX.length)}` : opt
                            )
                            .join(" · ")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-zinc-400">{formatFCFA(it.quantity * it.unit_price_fcfa)}</span>
                  </li>
                ))}
              </ul>
              {o.notes && <p className="mt-1.5 text-xs font-semibold text-amber-300">Note : {o.notes}</p>}

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <span className="text-sm font-bold text-white">
                  {formatFCFA(o.total_fcfa)}
                  {(o.discount_fcfa ?? 0) > 0 && (
                    <span className="ml-1.5 text-xs font-medium text-amber-300">
                      (remise {formatFCFA(o.discount_fcfa ?? 0)})
                    </span>
                  )}
                </span>
                {o.order_status === "ready" && (
                  <button
                    type="button"
                    disabled={servingId === o.id}
                    onClick={() => markServed(o.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-extrabold text-black hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" /> {servingId === o.id ? "…" : "Marquer servie"}
                  </button>
                )}
              </div>
            </article>
          ))}

          {error && <p className="text-sm font-semibold text-red-400">{error}</p>}
        </div>

        <footer className="space-y-2.5 border-t border-white/10 p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-zinc-400">Reste à payer</span>
            <span className="text-2xl font-black text-[#FACC15]">{formatFCFA(ft.dueFcfa)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/admin/caisse?table=${n}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-bold text-zinc-200 hover:border-white/30"
            >
              <Plus className="h-4 w-4" /> Ajouter des articles
            </Link>
            <button
              type="button"
              disabled={!canSettle}
              onClick={() => setPayingDue(ft.dueFcfa)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3 text-xs font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CreditCard className="h-4 w-4" /> Encaisser la table
            </button>
          </div>
          {!currentCashSession && (
            <p className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Lock className="h-3.5 w-3.5" /> Caisse fermée :
              <Link href="/admin/caisse" className="font-bold text-amber-300 underline">
                ouvrir la caisse
              </Link>
              pour encaisser ou ajouter des articles.
            </p>
          )}
        </footer>
      </aside>

      {payingDue !== null && (
        // Le fond du panneau ferme au clic : on isole la fenêtre de paiement
        <div onClick={(e) => e.stopPropagation()}>
          <PaymentModal totalFcfa={payingDue} onConfirm={confirmPayment} onClose={() => setPayingDue(null)} />
        </div>
      )}
    </div>
  );
}
