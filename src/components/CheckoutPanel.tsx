"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Smartphone,
  Trash2,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { buildWhatsAppOrderUrl, formatFCFA } from "@/lib/utils";
import { Order, PaymentMethod, ServiceType } from "@/types/street-chicken";
import DakarMap from "@/components/DakarMap";

interface CheckoutPanelProps {
  onOrderSuccess?: () => void;
  compact?: boolean;
}

export default function CheckoutPanel({
  onOrderSuccess,
  compact = false,
}: CheckoutPanelProps) {
  const router = useRouter();
  const {
    cart,
    cartSubtotal,
    deliveryQuote,
    cartTotal,
    serviceConfig,
    updateServiceConfig,
    updateCartItemQuantity,
    removeFromCart,
    placeOrder,
  } = useStreetChickenStore();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("wave");
  const [mobileMoneyPhone, setMobileMoneyPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const serviceOptions: Array<{
    id: ServiceType;
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "dine_in",
      label: "Sur place",
      sub: "À table",
      icon: UtensilsCrossed,
    },
    {
      id: "takeaway",
      label: "À emporter",
      sub: "Au comptoir",
      icon: ShoppingBag,
    },
    {
      id: "delivery",
      label: "Livraison",
      sub: "Dakar",
      icon: Truck,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (cart.length === 0) {
      setFormError("Ajoutez au moins un plat à votre panier.");
      return;
    }

    if (serviceConfig.serviceType === "delivery") {
      if (!serviceConfig.customerName.trim()) {
        setFormError("Indiquez votre nom pour la livraison.");
        return;
      }
      if (!serviceConfig.customerPhone.trim()) {
        setFormError("Indiquez un numéro joignable pour le livreur.");
        return;
      }
      if (!serviceConfig.deliveryAddressText.trim()) {
        setFormError("Indiquez votre quartier à Dakar.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        paymentMethod,
        // Toujours "pending" : tant que les webhooks Wave / Orange Money
        // (Lot 4) n'existent pas, rien ne prouve que le client a payé. C'est
        // le staff qui confirme l'encaissement (KDS, table ou livreur).
        paymentStatus: "pending",
      });
      setConfirmedOrder(order);
    } catch (err) {
      // Refus du serveur (plat épuisé, adresse hors zone…) : message lisible
      setFormError(
        err instanceof Error ? err.message : "La commande n'a pas pu être envoyée, réessayez."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const whatsappUrl = buildWhatsAppOrderUrl(confirmedOrder);
    return (
      <div className="space-y-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">
            Commande confirmée
          </span>
          <h3 className="mt-1 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white">
            {confirmedOrder.order_number}
          </h3>
          <p className="mt-2 text-sm text-zinc-300">
            Total :{" "}
            <strong className="text-white">
              {formatFCFA(confirmedOrder.total_fcfa)}
            </strong>{" "}
            · Transmise en cuisine.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              onOrderSuccess?.();
              router.push(`/suivi/${confirmedOrder.id}`);
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3.5 text-sm font-black text-black transition hover:bg-[#fde047]"
          >
            Suivre ma commande
            <ExternalLink className="h-4 w-4" />
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-[#25D366]/15 px-5 py-3 text-sm font-bold text-emerald-300 transition hover:bg-[#25D366]/25"
          >
            <MessageCircle className="h-4 w-4" />
            Envoyer sur WhatsApp
          </a>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#181818] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 text-zinc-400">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
          Votre panier est vide
        </h3>
        <p className="mt-1.5 text-sm text-zinc-400">
          Ajoutez un naan garni, des tenders ou un bucket pour commander.
        </p>
        <Link
          href="/#menu"
          onClick={() => onOrderSuccess?.()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-black text-black"
        >
          Voir la carte
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. Panier */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Votre commande ({cart.reduce((a, b) => a + b.quantity, 0)})
        </h3>
        <div className="space-y-2">
          {cart.map((item) => (
            <div
              key={item.cartItemId}
              className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#181818] p-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white truncate">
                  {item.product.name}
                </p>
                {item.optionsSummary.length > 0 && (
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {item.optionsSummary.join(" · ")}
                  </p>
                )}
                <p className="mt-1 text-xs font-extrabold text-[#FACC15]">
                  {formatFCFA(item.unitPriceFcfa * item.quantity)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateCartItemQuantity(item.cartItemId, -1)}
                  aria-label="Retirer un"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-zinc-200 hover:bg-white/10"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-bold">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateCartItemQuantity(item.cartItemId, 1)}
                  aria-label="Ajouter un"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-zinc-200 hover:bg-white/10"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeFromCart(item.cartItemId)}
                  aria-label="Supprimer l'article"
                  className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/15 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Mode de service */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Mode de service
        </h3>
        <div className="grid grid-cols-3 gap-2.5">
          {serviceOptions.map((opt) => {
            const Icon = opt.icon;
            const active = serviceConfig.serviceType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateServiceConfig({ serviceType: opt.id })}
                className={`flex flex-col items-center rounded-xl border p-3 text-center transition ${
                  active
                    ? "border-[#FACC15] bg-[#FACC15]/10 text-white"
                    : "border-white/10 bg-[#181818] text-zinc-300 hover:border-white/25"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    active ? "text-[#FACC15]" : "text-zinc-400"
                  }`}
                />
                <span className="mt-1.5 text-xs font-extrabold">{opt.label}</span>
                <span className="text-[11px] text-zinc-400">{opt.sub}</span>
              </button>
            );
          })}
        </div>

        {/* SUR PLACE : uniquement numéro de table (pas de nom/téléphone inutiles) */}
        {serviceConfig.serviceType === "dine_in" && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#181818] p-4">
            <div>
              <label
                htmlFor="table-number-input"
                className="block text-sm font-bold text-white"
              >
                Numéro de table
              </label>
              <p className="text-xs text-zinc-400">
                Servi directement à la table #{serviceConfig.tableNumber}
              </p>
            </div>
            <input
              id="table-number-input"
              type="number"
              min={1}
              max={40}
              value={serviceConfig.tableNumber}
              onChange={(e) =>
                updateServiceConfig({
                  tableNumber: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="w-20 rounded-xl border border-[#FACC15]/50 bg-[#111111] px-3 py-2 text-center text-lg font-extrabold text-[#FACC15] focus:border-[#FACC15] focus:outline-none"
            />
          </div>
        )}

        {/* À EMPORTER : uniquement heure de retrait + prénom optionnel */}
        {serviceConfig.serviceType === "takeaway" && (
          <div className="grid gap-3 rounded-xl border border-white/10 bg-[#181818] p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Clock className="h-3.5 w-3.5 text-[#FACC15]" />
                Heure de retrait
              </label>
              <select
                value={serviceConfig.pickupTime}
                onChange={(e) =>
                  updateServiceConfig({ pickupTime: e.target.value })
                }
                className="w-full rounded-xl border border-white/15 bg-[#111111] px-3 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="Dès que possible (15 min)">
                  Dès que possible (15 min)
                </option>
                <option value="Dans 30 minutes">Dans 30 minutes</option>
                <option value="Dans 45 minutes">Dans 45 minutes</option>
                <option value="Dans 1 heure">Dans 1 heure</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                Prénom (pour l&apos;appel comptoir)
              </label>
              <input
                type="text"
                value={serviceConfig.customerName}
                onChange={(e) =>
                  updateServiceConfig({ customerName: e.target.value })
                }
                placeholder="Ex : Moussa"
                className="w-full rounded-xl border border-white/15 bg-[#111111] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* LIVRAISON : Carte GPS + Quartier + Repère + Nom & Téléphone */}
        {serviceConfig.serviceType === "delivery" && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#181818] p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
                  <MapPin className="h-3.5 w-3.5" />
                  Point de livraison à Dakar
                </span>
                <span className="rounded-md bg-[#FACC15]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FACC15]">
                  {deliveryQuote.distanceKm.toFixed(1)} km ·{" "}
                  {formatFCFA(deliveryQuote.feeFcfa)}
                </span>
              </div>

              <DakarMap
                lat={serviceConfig.deliveryLat}
                lng={serviceConfig.deliveryLng}
                heightClass={compact ? "h-52" : "h-72"}
                onSelectLocation={({ lat, lng, neighborhood }) =>
                  updateServiceConfig({
                    deliveryLat: lat,
                    deliveryLng: lng,
                    ...(neighborhood
                      ? { deliveryAddressText: neighborhood }
                      : {}),
                  })
                }
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Quartier *
                  </label>
                  <input
                    type="text"
                    required
                    value={serviceConfig.deliveryAddressText}
                    onChange={(e) =>
                      updateServiceConfig({
                        deliveryAddressText: e.target.value,
                      })
                    }
                    placeholder="Ex : Almadies, Mermoz, Plateau..."
                    className="w-full rounded-xl border border-white/15 bg-[#111111] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Repère pour le livreur
                  </label>
                  <input
                    type="text"
                    value={serviceConfig.deliveryLandmark}
                    onChange={(e) =>
                      updateServiceConfig({ deliveryLandmark: e.target.value })
                    }
                    placeholder="Ex : En face de la pharmacie, portail noir"
                    className="w-full rounded-xl border border-white/15 bg-[#111111] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Nom complet *
                </label>
                <input
                  type="text"
                  required
                  value={serviceConfig.customerName}
                  onChange={(e) =>
                    updateServiceConfig({ customerName: e.target.value })
                  }
                  placeholder="Ex : Moussa Diop"
                  className="w-full rounded-xl border border-white/15 bg-[#181818] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Téléphone *
                </label>
                <input
                  type="tel"
                  required
                  value={serviceConfig.customerPhone}
                  onChange={(e) =>
                    updateServiceConfig({ customerPhone: e.target.value })
                  }
                  placeholder="+221 77 123 45 67"
                  className="w-full rounded-xl border border-white/15 bg-[#181818] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Paiement */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Paiement
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setPaymentMethod("wave")}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
              paymentMethod === "wave"
                ? "border-sky-400 bg-sky-500/15 text-white"
                : "border-white/10 bg-[#181818] text-zinc-300 hover:border-white/25"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold">Wave</p>
              <p className="text-[11px] text-zinc-400">Paiement mobile</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPaymentMethod("orange_money")}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
              paymentMethod === "orange_money"
                ? "border-[#FACC15] bg-[#FACC15]/15 text-white"
                : "border-white/10 bg-[#181818] text-zinc-300 hover:border-white/25"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500/20 text-orange-400">
              <QrCode className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold">Orange Money</p>
              <p className="text-[11px] text-zinc-400">Transfert mobile</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPaymentMethod("cash")}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
              paymentMethod === "cash"
                ? "border-emerald-500 bg-emerald-500/15 text-white"
                : "border-white/10 bg-[#181818] text-zinc-300 hover:border-white/25"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
              <Banknote className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold">Espèces</p>
              <p className="text-[11px] text-zinc-400">
                {serviceConfig.serviceType === "delivery"
                  ? "Au livreur"
                  : "Au comptoir"}
              </p>
            </div>
          </button>
        </div>

        {paymentMethod === "wave" && (
          <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-xs text-zinc-300">
            <p className="font-semibold text-sky-300">
              Wave · +221 77 123 45 67
            </p>
            <input
              type="tel"
              value={mobileMoneyPhone}
              onChange={(e) => setMobileMoneyPhone(e.target.value)}
              placeholder="Votre numéro Wave (optionnel)"
              className="mt-2 w-full rounded-lg border border-sky-400/30 bg-[#111111] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
        )}

        {paymentMethod === "orange_money" && (
          <div className="rounded-xl border border-orange-500/25 bg-orange-500/10 p-3 text-xs text-zinc-300">
            Règlement Orange Money sur le{" "}
            <strong className="text-white">+221 77 123 45 67</strong> après
            validation.
          </div>
        )}
      </div>

      {/* Total */}
      <div className="rounded-xl border border-white/10 bg-[#181818] p-4 space-y-2 text-sm">
        <div className="flex justify-between text-zinc-400">
          <span>Sous-total</span>
          <span>{formatFCFA(cartSubtotal)}</span>
        </div>
        {serviceConfig.serviceType === "delivery" && (
          <div className="flex justify-between text-zinc-400">
            <span>Livraison ({deliveryQuote.zoneLabel})</span>
            <span>{formatFCFA(deliveryQuote.feeFcfa)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-white/10 pt-2 text-base font-extrabold text-white">
          <span>Total</span>
          <span className="text-[#FACC15]">{formatFCFA(cartTotal)}</span>
        </div>
      </div>

      {formError && (
        <p className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-semibold text-red-200">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-6 py-4 text-base font-black text-black transition hover:bg-[#fde047] disabled:opacity-60"
      >
        {submitting
          ? "Envoi en cuisine..."
          : `Commander · ${formatFCFA(cartTotal)}`}
      </button>
    </form>
  );
}
