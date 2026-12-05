"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  MessageCircle,
  PackageCheck,
  Receipt,
  Truck,
  XCircle,
} from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import {
  buildWhatsAppOrderUrl,
  formatFCFA,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getServiceLabel,
} from "@/lib/utils";
import { Order, OrderStatus } from "@/types/street-chicken";

/** Fréquence de rafraîchissement du suivi en mode Supabase. */
const TRACKING_POLL_MS = 10_000;

/**
 * Commande suivie :
 *  - mode démo : lue directement dans le store (synchronisé entre onglets) ;
 *  - mode Supabase : lue via fetchTrackedOrder (fonction get_order_tracking),
 *    puis relue toutes les 10 s, car le temps réel n'est plus ouvert au public.
 */
function useTrackedOrder(orderId: string): { order: Order | null | undefined; error: string | null } {
  const { getOrderById, fetchTrackedOrder, isDemoMode } = useStreetChickenStore();
  const [remote, setRemote] = useState<Order | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemoMode) return;
    let active = true;
    const load = () =>
      fetchTrackedOrder(orderId)
        .then((o) => {
          if (!active) return;
          setRemote(o);
          setError(null);
        })
        .catch((e: unknown) => active && setError(e instanceof Error ? e.message : "Suivi indisponible."));
    void load();
    const id = setInterval(load, TRACKING_POLL_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [isDemoMode, orderId, fetchTrackedOrder]);

  if (isDemoMode) return { order: getOrderById(orderId) ?? null, error: null };
  return { order: remote, error };
}

const STEPS: Array<{
  key: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "pending",
    label: "Reçue",
    desc: "Ticket transmis en cuisine",
    icon: Receipt,
  },
  {
    key: "preparing",
    label: "En préparation",
    desc: "Friture & dressage minute",
    icon: ChefHat,
  },
  {
    key: "ready",
    label: "Prête / En route",
    desc: "Prête ou confiée au livreur",
    icon: Truck,
  },
  {
    key: "completed",
    label: "Livrée / Servie",
    desc: "Bon appétit avec Chicken Street !",
    icon: PackageCheck,
  },
];

function getStepIndex(status: OrderStatus): number {
  if (status === "pending") return 0;
  if (status === "preparing") return 1;
  if (status === "ready" || status === "delivering") return 2;
  if (status === "completed") return 3;
  return -1;
}

export default function OrderTrackingClient({ orderId }: { orderId: string }) {
  const { updateOrderStatus, isDemoMode, isHydrated } = useStreetChickenStore();
  const { order, error: trackingError } = useTrackedOrder(orderId);

  if (trackingError && !order) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/10 p-10 text-center text-sm text-red-200">
        {trackingError}
      </div>
    );
  }

  if (!isHydrated || order === undefined) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#141416] p-10 text-center text-sm text-zinc-400">
        Chargement du suivi en temps réel...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#141416] p-10 text-center">
        <XCircle className="mx-auto h-12 w-12 text-red-400" />
        <h2 className="mt-4 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white">
          Commande introuvable
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Aucune commande trouvée avec l&apos;identifiant « {orderId} ».
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-black"
          >
            Retour à l&apos;accueil
          </Link>
          {isDemoMode && (
            <Link
              href="/suivi/stc-1042"
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-bold text-white"
            >
              Voir commande démo STC-1042
            </Link>
          )}
        </div>
      </div>
    );
  }

  const activeStep = getStepIndex(order.order_status);
  const whatsappUrl = buildWhatsAppOrderUrl(order);

  const nextDemoStatus: Record<OrderStatus, OrderStatus | null> = {
    pending: "preparing",
    preparing: order.service_type === "delivery" ? "delivering" : "ready",
    ready: "completed",
    delivering: "completed",
    completed: null,
    cancelled: null,
  };

  const nextStatus = nextDemoStatus[order.order_status];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-[#F59E0B]"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour au menu
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-[family-name:var(--font-syne)] text-3xl font-extrabold text-white">
              Commande {order.order_number}
            </h1>
            <span className="rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 py-1 text-xs font-extrabold text-[#F59E0B]">
              {getServiceLabel(order.service_type, order.table_number)}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
            <Clock className="h-3.5 w-3.5" />
            Passée à{" "}
            {new Date(order.created_at).toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · Statut actuel :{" "}
            <strong className="text-white">
              {getOrderStatusLabel(order.order_status)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDemoMode && nextStatus && (
            <button
              type="button"
              onClick={() => void updateOrderStatus(order.id, nextStatus)}
              className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-4 py-2 text-xs font-bold text-amber-300 transition hover:bg-[#F59E0B] hover:text-black"
            >
              [Démo] Simuler : {getOrderStatusLabel(nextStatus)} →
            </button>
          )}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-[#25D366]/15 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-[#25D366]/25"
          >
            <MessageCircle className="h-4 w-4" />
            Contacter sur WhatsApp
          </a>
        </div>
      </div>

      {/* Barre de progression temps réel */}
      <div className="rounded-3xl border border-white/10 bg-[#141416] p-6 sm:p-8">
        {order.order_status === "cancelled" ? (
          <div className="flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-red-200">
            <XCircle className="h-6 w-6 shrink-0 text-red-400" />
            <div>
              <p className="font-bold">Commande annulée</p>
              <p className="text-xs text-red-300">
                Contactez le restaurant si besoin d&apos;assistance.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-4">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isDone = activeStep > idx;
              const isCurrent = activeStep === idx;

              return (
                <div
                  key={step.key}
                  className="relative flex items-start gap-3 sm:block"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition ${
                        isDone
                          ? "border-emerald-500 bg-emerald-500/20 text-emerald-400"
                          : isCurrent
                          ? "border-[#F59E0B] bg-gradient-to-br from-[#F59E0B] to-[#DC2626] text-white shadow-lg shadow-amber-600/30"
                          : "border-white/10 bg-black/30 text-zinc-500"
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-6 w-6" />
                      ) : (
                        <Icon className="h-5 w-5" />
                      )}
                    </div>
                  </div>
                  <div className="sm:mt-3">
                    <p
                      className={`text-sm font-extrabold ${
                        isDone || isCurrent ? "text-white" : "text-zinc-500"
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Détails commande */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#141416] p-6">
          <h2 className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
            Détail des plats
          </h2>
          <div className="mt-4 space-y-3">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 border-b border-white/5 pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {item.quantity}x {item.product_name}
                  </p>
                  {item.selected_options.length > 0 && (
                    <p className="text-xs text-zinc-400">
                      {item.selected_options.join(" · ")}
                    </p>
                  )}
                </div>
                <span className="text-sm font-bold text-[#F59E0B]">
                  {formatFCFA(item.unit_price_fcfa * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 space-y-1.5 border-t border-white/10 pt-4 text-sm">
            {order.delivery_fee_fcfa > 0 && (
              <div className="flex justify-between text-zinc-400">
                <span>Frais de livraison Dakar</span>
                <span>{formatFCFA(order.delivery_fee_fcfa)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white">
              <span>Total</span>
              <span className="text-[#F59E0B]">
                {formatFCFA(order.total_fcfa)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#141416] p-6 space-y-4">
          <h2 className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
            Informations &amp; Paiement
          </h2>
          <div className="space-y-2.5 text-sm text-zinc-300">
            <p>
              <span className="text-zinc-500">Client :</span>{" "}
              <strong className="text-white">{order.customer_name}</strong>
              {order.customer_phone ? ` (${order.customer_phone})` : ""}
            </p>
            <p>
              <span className="text-zinc-500">Paiement :</span>{" "}
              <strong className="text-white">
                {getPaymentMethodLabel(order.payment_method)}
              </strong>{" "}
              —{" "}
              <span
                className={
                  order.payment_status === "paid"
                    ? "font-bold text-emerald-400"
                    : "font-bold text-amber-400"
                }
              >
                {order.payment_status === "paid"
                  ? "Payé"
                  : order.payment_method === "cash"
                  ? "À régler"
                  : "Paiement à confirmer par le restaurant"}
              </span>
            </p>

            {order.service_type === "delivery" && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3.5 text-xs space-y-1">
                <p className="flex items-center gap-1.5 font-bold text-amber-300">
                  <MapPin className="h-3.5 w-3.5" />
                  {order.delivery_address_text || "Dakar"}
                </p>
                {order.delivery_landmark && (
                  <p className="text-zinc-300">
                    Repère : {order.delivery_landmark}
                  </p>
                )}
                {order.delivery_lat && order.delivery_lng && (
                  <p className="font-mono text-zinc-500">
                    GPS : {order.delivery_lat.toFixed(5)},{" "}
                    {order.delivery_lng.toFixed(5)}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
