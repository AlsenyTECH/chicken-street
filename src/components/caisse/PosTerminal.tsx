"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChefHat,
  LayoutGrid,
  Minus,
  Percent,
  Plus,
  Printer,
  Search,
  StickyNote,
  Trash2,
} from "lucide-react";
import { Order, OrderPayment, Product, SelectedOptionMap } from "@/types/street-chicken";
import { CaisseError, computeUnitPriceAndSummary, useStreetChickenStore } from "@/lib/store";
import {
  computeTicketTotals,
  Discount,
  DiscountType,
  PaymentSettlement,
  PosLine,
  validateDiscount,
} from "@/lib/caisse";
import { formatFCFA } from "@/lib/utils";
import PosOptionsModal from "./PosOptionsModal";
import PaymentModal from "./PaymentModal";
import { PrintJob } from "./usePrintJob";

/** Deux ajouts identiques (même produit, mêmes options, même note) fusionnent. */
function lineKey(productId: string, options: string[], note: string): string {
  return `${productId}::${[...options].sort().join("|")}::${note.trim()}`;
}

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export default function PosTerminal({
  onPrint,
  initialTableNumber = null,
}: {
  onPrint: (job: PrintJob) => void;
  /** Ouvre la caisse en « Sur place » sur cette table (lien depuis /admin/tables). */
  initialTableNumber?: number | null;
}) {
  const { categories, products, placePosOrder } = useStreetChickenStore();

  const [categoryId, setCategoryId] = useState("all");
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<PosLine[]>([]);
  // Valeurs initiales seulement : la page remonte le composant (key) quand la table change
  const [serviceType, setServiceType] = useState<"takeaway" | "dine_in">(
    initialTableNumber ? "dine_in" : "takeaway"
  );
  const [tableNumber, setTableNumber] = useState(initialTableNumber ?? 1);
  const [customerName, setCustomerName] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [discount, setDiscount] = useState<Discount | null>(null);
  const [showDiscountForm, setShowDiscountForm] = useState(false);
  const [optionsProduct, setOptionsProduct] = useState<Product | null>(null);
  const [editingNoteFor, setEditingNoteFor] = useState<string | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [lastSale, setLastSale] = useState<{
    order: Order;
    settlement: PaymentSettlement;
    /** true : addition ouverte, rien n'a été encaissé. */
    deferred: boolean;
  } | null>(null);
  const [sendingOpenTab, setSendingOpenTab] = useState(false);
  const [openTabError, setOpenTabError] = useState<string | null>(null);

  const totals = useMemo(() => computeTicketTotals(lines, discount), [lines, discount]);

  const visibleProducts = useMemo(() => {
    const q = normalize(search.trim());
    return products.filter(
      (p) =>
        (categoryId === "all" || p.category_id === categoryId) &&
        (q === "" || normalize(p.name).includes(q))
    );
  }, [products, categoryId, search]);

  const addLine = (product: Product, selected: SelectedOptionMap, quantity: number, note: string) => {
    const { unitPriceFcfa, optionsSummary } = computeUnitPriceAndSummary(product, selected);
    const key = lineKey(product.id, optionsSummary, note);
    setLines((prev) =>
      prev.some((l) => l.lineId === key)
        ? prev.map((l) => (l.lineId === key ? { ...l, quantity: l.quantity + quantity } : l))
        : [
            ...prev,
            {
              lineId: key,
              productId: product.id,
              name: product.name,
              quantity,
              unitPriceFcfa,
              options: optionsSummary,
              note: note.trim() || undefined,
            },
          ]
    );
  };

  const onProductTap = (p: Product) => {
    if (!p.is_available) return;
    if (p.options_json.length > 0) setOptionsProduct(p);
    else addLine(p, {}, 1, "");
  };

  const changeQty = (lineId: string, delta: number) =>
    setLines((prev) =>
      prev
        .map((l) => (l.lineId === lineId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );

  const setLineNote = (lineId: string, note: string) =>
    setLines((prev) => prev.map((l) => (l.lineId === lineId ? { ...l, note: note || undefined } : l)));

  const resetTicket = () => {
    setLines([]);
    setDiscount(null);
    setShowDiscountForm(false);
    setCustomerName("");
    setOrderNote("");
    setEditingNoteFor(null);
  };

  const handleConfirmPayment = async (tendered: OrderPayment[]): Promise<string | null> => {
    try {
      const sale = await placePosOrder({
        lines,
        serviceType,
        tableNumber: serviceType === "dine_in" ? tableNumber : null,
        customerName,
        customerPhone: "",
        discount,
        tendered,
        notes: orderNote,
      });
      setLastSale({ ...sale, deferred: false });
      setShowPayment(false);
      resetTicket();
      return null;
    } catch (e) {
      return e instanceof CaisseError ? e.message : "Erreur inattendue, réessayez.";
    }
  };

  /**
   * Addition ouverte : la commande part en cuisine sans passer par l'écran de
   * paiement. Elle sera encaissée avec le reste de la table (/admin/tables).
   */
  const handleSendOpenTab = async () => {
    setSendingOpenTab(true);
    setOpenTabError(null);
    try {
      const sale = await placePosOrder({
        lines,
        serviceType: "dine_in",
        tableNumber,
        customerName,
        customerPhone: "",
        discount,
        tendered: [],
        notes: orderNote,
        deferPayment: true,
      });
      setLastSale({ ...sale, deferred: true });
      resetTicket();
    } catch (e) {
      setOpenTabError(e instanceof CaisseError ? e.message : "Erreur inattendue, réessayez.");
    } finally {
      setSendingOpenTab(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
      {/* ------------------------------------------------ Produits */}
      <section className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un plat…"
            className="w-full rounded-xl border border-white/15 bg-[#141416] py-3 pl-10 pr-3 text-sm text-white"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {[{ id: "all", name: "Tout" }, ...categories].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                categoryId === c.id ? "bg-[#F59E0B] text-black" : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
          {visibleProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={!p.is_available}
              onClick={() => onProductTap(p)}
              className="flex min-h-24 flex-col justify-between rounded-2xl border border-white/10 bg-[#141416] p-3 text-left transition hover:border-[#F59E0B]/60 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="line-clamp-2 text-sm font-bold text-white">{p.name}</span>
              <span className="mt-2 flex items-center justify-between text-xs">
                <span className="font-extrabold text-amber-300">{formatFCFA(p.price_fcfa)}</span>
                {!p.is_available ? (
                  <span className="font-bold text-red-400">Épuisé</span>
                ) : (
                  p.options_json.length > 0 && <span className="text-zinc-500">options</span>
                )}
              </span>
            </button>
          ))}
          {visibleProducts.length === 0 && (
            <p className="col-span-full py-8 text-center text-sm text-zinc-500">Aucun plat trouvé.</p>
          )}
        </div>
      </section>

      {/* ------------------------------------------------ Ticket */}
      <section className="flex flex-col rounded-3xl border border-white/10 bg-[#141416] p-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)]">
        <div className="grid grid-cols-2 gap-2">
          {(["takeaway", "dine_in"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setServiceType(t)}
              className={`rounded-xl py-2.5 text-xs font-bold ${
                serviceType === t ? "bg-white text-black" : "bg-white/5 text-zinc-300"
              }`}
            >
              {t === "takeaway" ? "À emporter" : "Sur place"}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          {serviceType === "dine_in" && (
            <label className="flex items-center gap-2 text-xs text-zinc-400">
              Table
              <input
                type="number"
                min={1}
                value={tableNumber}
                onChange={(e) => setTableNumber(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 rounded-lg border border-white/15 bg-[#0B0B0C] px-2 py-1.5 text-sm text-white"
              />
            </label>
          )}
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Nom client (facultatif)"
            maxLength={60}
            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0B0B0C] px-2.5 py-1.5 text-sm text-white"
          />
        </div>

        <div className="mt-3 min-h-32 flex-1 space-y-2 overflow-y-auto">
          {lines.length === 0 && (
            <p className="py-10 text-center text-sm text-zinc-500">Touchez un plat pour l&apos;ajouter.</p>
          )}
          {lines.map((l) => (
            <div key={l.lineId} className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">{l.name}</p>
                  {l.options.length > 0 && <p className="text-xs text-zinc-400">{l.options.join(" · ")}</p>}
                  {l.note && <p className="text-xs font-semibold text-amber-300">📝 {l.note}</p>}
                </div>
                <span className="shrink-0 text-sm font-bold text-white">
                  {formatFCFA(l.quantity * l.unitPriceFcfa)}
                </span>
              </div>
              {editingNoteFor === l.lineId ? (
                <input
                  autoFocus
                  defaultValue={l.note ?? ""}
                  maxLength={80}
                  placeholder="ex. sans piment"
                  onBlur={(e) => {
                    setLineNote(l.lineId, e.target.value.trim());
                    setEditingNoteFor(null);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  className="mt-2 w-full rounded-lg border border-white/15 bg-[#0B0B0C] px-2.5 py-1.5 text-xs text-white"
                />
              ) : (
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => changeQty(l.lineId, -1)} className="rounded-lg bg-white/5 p-1.5 text-zinc-300" aria-label="Moins">
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-white">{l.quantity}</span>
                    <button type="button" onClick={() => changeQty(l.lineId, 1)} className="rounded-lg bg-white/5 p-1.5 text-zinc-300" aria-label="Plus">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setEditingNoteFor(l.lineId)} className="rounded-lg bg-white/5 p-1.5 text-zinc-300" aria-label="Note cuisine">
                      <StickyNote className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => changeQty(l.lineId, -l.quantity)} className="rounded-lg bg-red-500/10 p-1.5 text-red-300" aria-label="Retirer">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {lines.length > 0 && (
          <input
            value={orderNote}
            onChange={(e) => setOrderNote(e.target.value)}
            maxLength={120}
            placeholder="Note générale cuisine (facultatif)"
            className="mt-3 w-full rounded-lg border border-white/15 bg-[#0B0B0C] px-2.5 py-2 text-xs text-white"
          />
        )}

        {showDiscountForm && (
          <DiscountForm
            subtotalFcfa={totals.subtotalFcfa}
            initial={discount}
            onApply={(d) => {
              setDiscount(d);
              setShowDiscountForm(false);
            }}
            onCancel={() => setShowDiscountForm(false)}
          />
        )}

        <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm">
          <div className="flex justify-between text-zinc-400">
            <span>Sous-total</span>
            <span>{formatFCFA(totals.subtotalFcfa)}</span>
          </div>
          {discount && (
            <div className="flex items-center justify-between text-amber-300">
              <span>
                Remise {discount.type === "percent" ? `${discount.value} %` : ""} · {discount.reason}
              </span>
              <span className="flex items-center gap-2">
                - {formatFCFA(totals.discountFcfa)}
                <button type="button" onClick={() => setDiscount(null)} className="text-xs text-red-300 underline">
                  retirer
                </button>
              </span>
            </div>
          )}
          <div className="flex justify-between text-xl font-black text-white">
            <span>Total</span>
            <span>{formatFCFA(totals.totalFcfa)}</span>
          </div>
        </div>

        {serviceType === "dine_in" && (
          <button
            type="button"
            disabled={lines.length === 0 || sendingOpenTab}
            onClick={handleSendOpenTab}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 py-3 text-sm font-extrabold text-amber-200 hover:bg-amber-400/20 disabled:opacity-40"
          >
            <ChefHat className="h-4 w-4" />
            {sendingOpenTab ? "Envoi…" : "Envoyer en cuisine (addition ouverte)"}
          </button>
        )}
        {openTabError && serviceType === "dine_in" && (
          <p className="mt-2 text-xs font-semibold text-red-400">{openTabError}</p>
        )}

        <div className="mt-3 grid grid-cols-[auto_auto_1fr] gap-2">
          <button
            type="button"
            disabled={lines.length === 0}
            onClick={() => setShowDiscountForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-xs font-bold text-zinc-200 disabled:opacity-40"
          >
            <Percent className="h-4 w-4" /> Remise
          </button>
          <button
            type="button"
            disabled={lines.length === 0}
            onClick={resetTicket}
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-3 text-xs font-bold text-red-300 disabled:opacity-40"
          >
            Vider
          </button>
          <button
            type="button"
            disabled={lines.length === 0}
            onClick={() => setShowPayment(true)}
            className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3 text-sm font-extrabold text-white disabled:opacity-40"
          >
            Encaisser {formatFCFA(totals.totalFcfa)}
          </button>
        </div>
      </section>

      {optionsProduct && (
        <PosOptionsModal
          product={optionsProduct}
          onClose={() => setOptionsProduct(null)}
          onAdd={(selected, qty, note) => {
            addLine(optionsProduct, selected, qty, note);
            setOptionsProduct(null);
          }}
        />
      )}

      {showPayment && (
        <PaymentModal
          totalFcfa={totals.totalFcfa}
          onConfirm={handleConfirmPayment}
          onClose={() => setShowPayment(false)}
        />
      )}

      {lastSale && (
        <SaleDoneModal
          order={lastSale.order}
          settlement={lastSale.settlement}
          deferred={lastSale.deferred}
          onPrint={onPrint}
          onClose={() => setLastSale(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function DiscountForm({
  subtotalFcfa,
  initial,
  onApply,
  onCancel,
}: {
  subtotalFcfa: number;
  initial: Discount | null;
  onApply: (d: Discount) => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState<DiscountType>(initial?.type ?? "percent");
  const [value, setValue] = useState(initial ? String(initial.value) : "");
  const [reason, setReason] = useState(initial?.reason ?? "");
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    const d: Discount = { type, value: Number(value.replace(",", ".")), reason: reason.trim() };
    const err = validateDiscount(d, subtotalFcfa);
    if (err) setError(err);
    else onApply(d);
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
      <div className="flex gap-2">
        {(["percent", "fixed"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${type === t ? "bg-amber-400 text-black" : "bg-white/5 text-zinc-300"}`}
          >
            {t === "percent" ? "En %" : "En FCFA"}
          </button>
        ))}
      </div>
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={type === "percent" ? "ex. 10" : "ex. 1000"}
        className="w-full rounded-lg border border-white/15 bg-[#0B0B0C] px-2.5 py-1.5 text-sm text-white"
      />
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={80}
        placeholder="Motif obligatoire (geste commercial, staff…)"
        className="w-full rounded-lg border border-white/15 bg-[#0B0B0C] px-2.5 py-1.5 text-sm text-white"
      />
      {error && <p className="text-xs font-semibold text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-lg bg-white/5 py-2 text-xs font-bold text-zinc-300">
          Annuler
        </button>
        <button type="button" onClick={apply} className="flex-1 rounded-lg bg-amber-400 py-2 text-xs font-extrabold text-black">
          Appliquer
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function SaleDoneModal({
  order,
  settlement,
  deferred,
  onPrint,
  onClose,
}: {
  order: Order;
  settlement: PaymentSettlement;
  deferred: boolean;
  onPrint: (job: PrintJob) => void;
  onClose: () => void;
}) {
  const job = (kind: "client" | "kitchen" | "both"): PrintJob => ({
    kind,
    order,
    tenderedFcfa: settlement.tenderedFcfa,
    changeFcfa: settlement.changeFcfa,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-emerald-500/30 bg-[#141416] p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h2 className="mt-2 text-xl font-extrabold text-white">Commande {order.order_number} envoyée en cuisine</h2>
        {deferred ? (
          <p className="mt-1 text-sm text-zinc-400">
            Table {order.table_number} · addition ouverte :{" "}
            <span className="font-bold text-amber-300">{formatFCFA(order.total_fcfa)}</span> à régler
            plus tard
          </p>
        ) : (
          <p className="text-sm text-zinc-400">{formatFCFA(order.total_fcfa)} encaissés</p>
        )}
        {!deferred && settlement.changeFcfa > 0 && (
          <p className="mt-4 rounded-2xl bg-emerald-500/15 py-3 text-2xl font-black text-emerald-300">
            Rendre {formatFCFA(settlement.changeFcfa)}
          </p>
        )}
        {/* Addition ouverte : pas de ticket client (rien n'est payé), seulement le bon cuisine */}
        <div className={`mt-5 grid gap-2 ${deferred ? "grid-cols-1" : "grid-cols-3"}`}>
          {(deferred
            ? ([["kitchen", "Imprimer le bon cuisine"]] as const)
            : ([
                ["client", "Ticket client"],
                ["kitchen", "Bon cuisine"],
                ["both", "Les deux"],
              ] as const)
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={() => onPrint(job(kind))}
              className="inline-flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-bold text-zinc-200 hover:border-white/30"
            >
              <Printer className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
        {deferred && (
          <Link
            href="/admin/tables"
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-bold text-zinc-200 hover:border-white/30"
          >
            <LayoutGrid className="h-4 w-4" /> Voir le plan de salle
          </Link>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-extrabold text-black"
        >
          Nouvelle commande
        </button>
      </div>
    </div>
  );
}
