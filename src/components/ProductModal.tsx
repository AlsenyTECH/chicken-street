"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { Product, SelectedOptionMap } from "@/types/street-chicken";
import { formatFCFA } from "@/lib/utils";
import { useStreetChickenStore } from "@/lib/store";

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
}

function getDefaultSelections(product: Product): SelectedOptionMap {
  const defaults: SelectedOptionMap = {};
  for (const group of product.options_json) {
    if (group.type === "single" && group.choices.length > 0) {
      defaults[group.id] = [group.choices[0].label];
    } else {
      defaults[group.id] = [];
    }
  }
  return defaults;
}

function ProductModalBody({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { addToCart, setIsCartOpen } = useStreetChickenStore();
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState<SelectedOptionMap>(() =>
    getDefaultSelections(product)
  );

  const unitPrice = useMemo(() => {
    let delta = 0;
    for (const group of product.options_json) {
      const chosen = selected[group.id] || [];
      for (const label of chosen) {
        const ch = group.choices.find((c) => c.label === label);
        if (ch) delta += ch.price_delta;
      }
    }
    return Math.max(100, product.price_fcfa + delta);
  }, [product, selected]);

  const toggleChoice = (
    groupId: string,
    type: "single" | "multiple",
    choiceLabel: string
  ) => {
    setSelected((prev) => {
      const current = prev[groupId] || [];
      if (type === "single") {
        return { ...prev, [groupId]: [choiceLabel] };
      }
      const exists = current.includes(choiceLabel);
      return {
        ...prev,
        [groupId]: exists
          ? current.filter((l) => l !== choiceLabel)
          : [...current, choiceLabel],
      };
    });
  };

  const handleAdd = () => {
    addToCart(product, quantity, selected);
    onClose();
    setIsCartOpen(true);
  };

  return (
    <div className="flex max-h-[90svh] flex-col">
      <div className="relative h-52 w-full shrink-0 overflow-hidden bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.image_url}
          alt={product.name}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-black/25 to-transparent" />
        <button
          type="button"
          onClick={onClose}
          autoFocus
          aria-label="Fermer"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="absolute bottom-3 left-5 right-5">
          <h1
            id="product-modal-title"
            className="font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white"
          >
            {product.name}
          </h1>
          <p className="text-sm font-bold text-[#FACC15]">
            {formatFCFA(product.price_fcfa)}
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <p className="text-sm text-zinc-300 leading-relaxed">
          {product.description}
        </p>

        {product.options_json.map((group) => (
          <div
            key={group.id}
            className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                {group.label}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                {group.type === "single" ? "1 choix" : "Au choix"}
              </span>
            </div>

            <div className="space-y-2">
              {group.choices.map((choice) => {
                const active = (selected[group.id] || []).includes(
                  choice.label
                );
                return (
                  <button
                    key={choice.label}
                    type="button"
                    onClick={() =>
                      toggleChoice(group.id, group.type, choice.label)
                    }
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                      active
                        ? "border-[#FACC15] bg-[#FACC15]/15 text-white"
                        : "border-white/10 bg-black/25 text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          active
                            ? "border-[#FACC15] bg-[#FACC15] text-black"
                            : "border-zinc-600"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                      </span>
                      {choice.label}
                    </span>
                    <span className="text-xs font-bold text-[#FACC15]">
                      {choice.price_delta === 0
                        ? "Inclus"
                        : choice.price_delta > 0
                        ? `+${formatFCFA(choice.price_delta)}`
                        : formatFCFA(choice.price_delta)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#111111] p-4">
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 p-1">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Réduire la quantité"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-7 text-center text-sm font-extrabold">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => q + 1)}
            aria-label="Augmenter la quantité"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-black text-black transition hover:bg-[#fde047]"
        >
          <ShoppingBag className="h-4 w-4" />
          Ajouter · {formatFCFA(unitPrice * quantity)}
        </button>
      </div>
    </div>
  );
}

export default function ProductModal({ product, onClose }: ProductModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product && !dialog.open) {
      dialog.showModal();
    } else if (!product && dialog.open) {
      dialog.close();
    }
  }, [product]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      aria-labelledby="product-modal-title"
      className="m-auto w-[min(94vw,540px)] max-h-[90svh] overflow-hidden rounded-2xl border border-white/15 bg-[#181818] p-0 text-[#FAFAFA] shadow-2xl"
    >
      {product && (
        <ProductModalBody
          key={product.id}
          product={product}
          onClose={onClose}
        />
      )}
    </dialog>
  );
}
