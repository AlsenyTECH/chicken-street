"use client";

import React, { useMemo, useState } from "react";
import { Banknote, Smartphone, X } from "lucide-react";
import { OrderPayment, PaymentMethod } from "@/types/street-chicken";
import { settlePayments } from "@/lib/caisse";
import { formatFCFA } from "@/lib/utils";

type Amounts = Record<PaymentMethod, string>;

const EMPTY: Amounts = { cash: "", wave: "", orange_money: "" };

/** "" -> 0 ; "5 000" -> 5000 ; texte invalide -> NaN (refusé par settlePayments). */
function parseFcfa(value: string): number {
  const v = value.replace(/\s/g, "");
  if (v === "") return 0;
  return /^\d+$/.test(v) ? Number(v) : Number.NaN;
}

const METHODS: { id: PaymentMethod; label: string; icon: typeof Banknote; color: string }[] = [
  { id: "cash", label: "Espèces", icon: Banknote, color: "text-emerald-400" },
  { id: "wave", label: "Wave", icon: Smartphone, color: "text-sky-400" },
  { id: "orange_money", label: "Orange Money", icon: Smartphone, color: "text-orange-400" },
];

export default function PaymentModal({
  totalFcfa,
  onConfirm,
  onClose,
}: {
  totalFcfa: number;
  /** Renvoie un message d'erreur, ou null si l'encaissement est enregistré. */
  onConfirm: (tendered: OrderPayment[]) => Promise<string | null>;
  onClose: () => void;
}) {
  const [amounts, setAmounts] = useState<Amounts>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const tendered: OrderPayment[] = useMemo(
    () => METHODS.map((m) => ({ method: m.id, amount_fcfa: parseFcfa(amounts[m.id]) })),
    [amounts]
  );
  const settlement = useMemo(() => settlePayments(totalFcfa, tendered), [totalFcfa, tendered]);
  const anyInput = Object.values(amounts).some((v) => v.trim() !== "");

  const setAll = (method: PaymentMethod) =>
    setAmounts({ ...EMPTY, [method]: String(totalFcfa) });

  // Espèces : complète ce que le mobile money ne couvre pas, ou un billet rond
  const mobile =
    (parseFcfa(amounts.wave) || 0) + (parseFcfa(amounts.orange_money) || 0);
  const cashDue = Math.max(totalFcfa - mobile, 0);
  const cashQuick = Array.from(new Set([cashDue, 2000, 5000, 10000, 20000])).filter(
    (v) => v >= cashDue && v > 0
  );

  const confirm = async () => {
    setBusy(true);
    setServerError(null);
    const err = await onConfirm(tendered);
    setBusy(false);
    if (err) setServerError(err);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-[#141416] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-white">Encaisser</h2>
          <button type="button" onClick={onClose} className="rounded-xl bg-white/5 p-2 text-zinc-300 hover:bg-white/10" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-3xl font-black text-[#FACC15]">{formatFCFA(totalFcfa)}</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAll(m.id)}
              className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5 text-xs font-bold text-zinc-200 hover:border-white/30"
            >
              Tout en {m.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3">
          {METHODS.map((m) => {
            const Icon = m.icon;
            return (
              <label key={m.id} className="flex items-center gap-3">
                <span className={`flex w-36 items-center gap-2 text-sm font-semibold ${m.color}`}>
                  <Icon className="h-4 w-4" /> {m.label}
                </span>
                <input
                  inputMode="numeric"
                  value={amounts[m.id]}
                  onChange={(e) => setAmounts((a) => ({ ...a, [m.id]: e.target.value }))}
                  placeholder="0"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-2.5 text-right text-base font-bold text-white"
                />
              </label>
            );
          })}
        </div>

        {cashQuick.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="self-center text-xs text-zinc-500">Espèces reçues :</span>
            {cashQuick.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmounts((a) => ({ ...a, cash: String(v) }))}
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-300"
              >
                {formatFCFA(v)}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 space-y-1.5 rounded-2xl border border-white/10 bg-black/30 p-4 text-sm">
          <div className="flex justify-between text-zinc-300">
            <span>Remis</span>
            <span>{Number.isNaN(settlement.tenderedFcfa) ? "—" : formatFCFA(settlement.tenderedFcfa)}</span>
          </div>
          {settlement.ok ? (
            <div className="flex justify-between text-lg font-extrabold text-emerald-400">
              <span>Monnaie à rendre</span>
              <span>{formatFCFA(settlement.changeFcfa)}</span>
            </div>
          ) : (
            anyInput && <p className="font-semibold text-red-400">{settlement.error}</p>
          )}
        </div>

        {serverError && <p className="mt-3 text-sm font-semibold text-red-400">{serverError}</p>}

        <button
          type="button"
          disabled={!settlement.ok || busy}
          onClick={confirm}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3.5 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Enregistrement…" : "Valider l'encaissement"}
        </button>
      </div>
    </div>
  );
}
