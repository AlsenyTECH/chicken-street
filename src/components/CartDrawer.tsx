"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import CheckoutPanel from "@/components/CheckoutPanel";

export default function CartDrawer() {
  const { isCartOpen, setIsCartOpen } = useStreetChickenStore();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isCartOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isCartOpen && dialog.open) {
      dialog.close();
    }
  }, [isCartOpen]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (e.target === dialog) {
      setIsCartOpen(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        setIsCartOpen(false);
      }}
      onClick={handleBackdropClick}
      aria-labelledby="cart-drawer-title"
      className="ml-auto mr-0 my-0 h-dvh max-h-dvh w-[min(100vw,500px)] border-l border-white/10 bg-[#111111] p-0 text-[#FAFAFA] shadow-2xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#181818] px-5 py-4">
          <div>
            <h1
              id="cart-drawer-title"
              className="font-[family-name:var(--font-syne)] text-xl font-extrabold text-white"
            >
              Votre Panier
            </h1>
            <Link
              href="/commander"
              onClick={() => setIsCartOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FACC15] hover:underline"
            >
              Ouvrir en pleine page <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            autoFocus
            aria-label="Fermer le panier"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {isCartOpen && (
            <CheckoutPanel
              compact
              onOrderSuccess={() => setIsCartOpen(false)}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
