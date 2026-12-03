"use client";

import React, { useMemo, useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { Product, SelectedOptionMap } from "@/types/street-chicken";
import { computeUnitPriceAndSummary } from "@/lib/store";
import { formatFCFA } from "@/lib/utils";

/** Par défaut : premier choix des groupes « single », rien pour les « multiple ». */
function defaultSelections(product: Product): SelectedOptionMap {
  const out: SelectedOptionMap = {};
  for (const g of product.options_json) {
    out[g.id] = g.type === "single" && g.choices.length > 0 ? [g.choices[0].label] : [];
  }
  return out;
}

export default function PosOptionsModal({
  product,
  onAdd,
  onClose,
}: {
  product: Product;
  onAdd: (selected: SelectedOptionMap, quantity: number, note: string) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<SelectedOptionMap>(() => defaultSelections(product));
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");

  const { unitPriceFcfa } = useMemo(
    () => computeUnitPriceAndSummary(product, selected),
    [product, selected]
  );

  const toggle = (groupId: string, type: "single" | "multiple", label: string) => {
    setSelected((prev) => {
      if (type === "single") return { ...prev, [groupId]: [label] };
      const cur = prev[groupId] ?? [];
      return {
        ...prev,
        [groupId]: cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label],
      };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-[#141416] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">{product.name}</h2>
            <p className="text-sm text-amber-300">{formatFCFA(unitPriceFcfa)} / unité</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-white/5 p-2 text-zinc-300 hover:bg-white/10" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {product.options_json.map((g) => (
            <div key={g.id}>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-400">
                {g.label} {g.type === "multiple" && <span className="normal-case">(plusieurs choix)</span>}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {g.choices.map((c) => {
                  const active = (selected[g.id] ?? []).includes(c.label);
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => toggle(g.id, g.type, c.label)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-3 text-left text-sm font-semibold transition ${
                        active
                          ? "border-[#F59E0B] bg-[#F59E0B]/15 text-white"
                          : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      <span>
                        {c.label}
                        {c.price_delta !== 0 && (
                          <span className="block text-xs text-amber-300">
                            {c.price_delta > 0 ? "+" : ""}
                            {formatFCFA(c.price_delta)}
                          </span>
                        )}
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0 text-[#F59E0B]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Note cuisine
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={80}
              placeholder="ex. sans piment, bien chaud"
              className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <div className="flex items-center rounded-xl border border-white/15">
            <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="p-3 text-zinc-300" aria-label="Moins">
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center font-bold text-white">{quantity}</span>
            <button type="button" onClick={() => setQuantity((q) => q + 1)} className="p-3 text-zinc-300" aria-label="Plus">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onAdd(selected, quantity, note)}
            className="flex-1 rounded-xl bg-[#F59E0B] py-3 text-sm font-extrabold text-black hover:bg-amber-500"
          >
            Ajouter · {formatFCFA(unitPriceFcfa * quantity)}
          </button>
        </div>
      </div>
    </div>
  );
}
