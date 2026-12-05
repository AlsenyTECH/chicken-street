"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, ShoppingBag, UtensilsCrossed, Clock, User } from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { formatFCFA } from "@/lib/utils";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function Navbar() {
  const pathname = usePathname();
  const { cartCount, cartTotal, setIsCartOpen, serviceConfig } =
    useStreetChickenStore();

  const isAdmin = pathname?.startsWith("/admin");

  const serviceBadge =
    serviceConfig.serviceType === "dine_in"
      ? {
          icon: UtensilsCrossed,
          text: `Table ${serviceConfig.tableNumber}`,
          color: "border-white/15 bg-white/5 text-white",
        }
      : serviceConfig.serviceType === "takeaway"
      ? {
          icon: Clock,
          text: "À emporter",
          color: "border-white/15 bg-white/5 text-white",
        }
      : {
          icon: MapPin,
          text: serviceConfig.deliveryAddressText || "Livraison Dakar",
          color: "border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]",
        };

  const BadgeIcon = serviceBadge.icon;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#111111]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FACC15]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/chicken-street-logo.jpg"
            alt="Logo Chicken Street"
            className="h-11 w-11 rounded-full border border-white/20 object-cover"
          />
          <div>
            <span className="block font-[family-name:var(--font-syne)] text-base font-extrabold tracking-tight text-white leading-none sm:text-lg">
              CHICKEN <span className="text-[#FACC15]">STREET</span>
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
              Naan &amp; Fried Chicken · Dakar
            </span>
          </div>
        </Link>

        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-7 text-sm font-semibold text-zinc-300 lg:flex"
        >
          <Link href="/#reels" className="transition-colors hover:text-[#FACC15]">
            En images
          </Link>
          <Link href="/#menu" className="transition-colors hover:text-[#FACC15]">
            La Carte
          </Link>
          <Link
            href="/commander"
            className="transition-colors hover:text-[#FACC15]"
          >
            Commander
          </Link>
          {/* Lien vers la commande de démo : inutile en ligne (le client reçoit
              le lien de SA commande après validation) */}
          {!isSupabaseConfigured() && (
            <Link
              href="/suivi/stc-1042"
              className="transition-colors hover:text-[#FACC15]"
            >
              Suivi commande
            </Link>
          )}
          <Link
            href="/admin"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              isAdmin
                ? "border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]"
                : "border-white/15 bg-white/5 text-zinc-300 hover:border-white/30"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Espace Pro
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className={`hidden items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition hover:border-white/30 sm:inline-flex ${serviceBadge.color}`}
          >
            <BadgeIcon className="h-3.5 w-3.5 text-[#FACC15]" />
            <span className="max-w-[130px] truncate">{serviceBadge.text}</span>
          </button>

          <Link
            href="/admin"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-zinc-200 lg:hidden"
            aria-label="Espace Pro"
          >
            <User className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-extrabold text-black transition hover:bg-[#fde047] active:scale-[0.98]"
            aria-label="Ouvrir le panier"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Panier</span>
            <span className="rounded bg-black/15 px-1.5 py-0.5 text-xs font-black">
              {cartCount > 0 ? `${cartCount} · ${formatFCFA(cartTotal)}` : "0"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
