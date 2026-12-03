"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  ExternalLink,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useStreetChickenStore } from "@/lib/store";
import {
  formatFCFA,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getServiceLabel,
  playKitchenBeep,
} from "@/lib/utils";
import { Order, OrderStatus } from "@/types/street-chicken";

export default function AdminKdsPage() {
  const { orders, updateOrderStatus, updatePaymentStatus } =
    useStreetChickenStore();
  const [filter, setFilter] = useState<"active" | OrderStatus>("active");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [flashBanner, setFlashBanner] = useState(false);

  const prevPendingIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const currentPending = new Set(
      orders.filter((o) => o.order_status === "pending").map((o) => o.id)
    );
    if (prevPendingIdsRef.current !== null) {
      for (const id of currentPending) {
        if (!prevPendingIdsRef.current.has(id)) {
          if (soundEnabled) {
            playKitchenBeep();
          }
          setFlashBanner(true);
          const t = setTimeout(() => setFlashBanner(false), 3500);
          return () => clearTimeout(t);
        }
      }
    }
    prevPendingIdsRef.current = currentPending;
  }, [orders, soundEnabled]);

  const filteredOrders = useMemo(() => {
    if (filter === "active") {
      return orders.filter(
        (o) => o.order_status !== "completed" && o.order_status !== "cancelled"
      );
    }
    return orders.filter((o) => o.order_status === filter);
  }, [orders, filter]);

  const counts = useMemo(
    () => ({
      pending: orders.filter((o) => o.order_status === "pending").length,
      preparing: orders.filter((o) => o.order_status === "preparing").length,
      ready: orders.filter(
        (o) => o.order_status === "ready" || o.order_status === "delivering"
      ).length,
    }),
    [orders]
  );

  const getChannelStyle = (order: Order) => {
    if (order.service_type === "dine_in") {
      return {
        badge: "border-emerald-500/40 bg-emerald-500/20 text-emerald-300",
        icon: UtensilsCrossed,
      };
    }
    if (order.service_type === "takeaway") {
      return {
        badge: "border-amber-500/40 bg-amber-500/20 text-amber-300",
        icon: ShoppingBag,
      };
    }
    return {
      badge: "border-[#F59E0B]/40 bg-[#F59E0B]/20 text-amber-300",
      icon: Truck,
    };
  };

  const getNextAction = (
    order: Order
  ): { label: string; next: OrderStatus; color: string } | null => {
    if (order.order_status === "pending") {
      return {
        label: "Lancer préparation",
        next: "preparing",
        color: "bg-[#F59E0B] hover:bg-amber-600 text-black",
      };
    }
    if (order.order_status === "preparing") {
      return {
        label: "Marquer Prête",
        next: "ready",
        color: "bg-[#DC2626] hover:bg-red-700 text-white",
      };
    }
    if (order.order_status === "ready") {
      return order.service_type === "delivery"
        ? {
            label: "Partir en livraison",
            next: "delivering",
            color: "bg-sky-500 hover:bg-sky-600 text-white",
          }
        : {
            label: "Servie / Remise",
            next: "completed",
            color: "bg-emerald-500 hover:bg-emerald-600 text-white",
          };
    }
    if (order.order_status === "delivering") {
      return {
        label: "Confirmer Livrée",
        next: "completed",
        color: "bg-emerald-500 hover:bg-emerald-600 text-white",
      };
    }
    return null;
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
              Écran Cuisine &amp; Caisse (KDS)
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Suivi des tickets Street Chicken en temps réel · Changement de
              statut en 1 clic.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenBeep();
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                soundEnabled
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-white/15 bg-white/5 text-zinc-400"
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4" />
                  Bipeur actif
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" />
                  Son coupé
                </>
              )}
            </button>

            <button
              type="button"
              onClick={playKitchenBeep}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#F59E0B]"
            >
              <BellRing className="h-3.5 w-3.5 text-[#F59E0B]" />
              Tester bip
            </button>
          </div>
        </div>

        {flashBanner && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#F59E0B] bg-[#F59E0B]/20 p-4 text-sm font-extrabold text-white animate-pulse">
            <BellRing className="h-5 w-5 text-[#F59E0B]" />
            Nouvelle commande reçue en cuisine !
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
            <p className="text-xs font-bold uppercase text-red-300">
              En attente
            </p>
            <p className="mt-1 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-xs font-bold uppercase text-amber-300">
              En préparation
            </p>
            <p className="mt-1 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white">
              {counts.preparing}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <p className="text-xs font-bold uppercase text-emerald-300">
              Prêtes / En route
            </p>
            <p className="mt-1 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white">
              {counts.ready}
            </p>
          </div>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {[
            { id: "active", label: "Actives" },
            { id: "pending", label: "Reçues" },
            { id: "preparing", label: "En préparation" },
            { id: "ready", label: "Prêtes" },
            { id: "completed", label: "Terminées" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as "active" | OrderStatus)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                filter === tab.id
                  ? "bg-[#F59E0B] text-black"
                  : "border border-white/10 bg-[#141416] text-zinc-300 hover:border-white/25"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-[#141416] p-10 text-center">
            <ChefHat className="mx-auto h-10 w-10 text-zinc-500" />
            <p className="mt-3 text-sm font-bold text-zinc-300">
              Aucun ticket dans cette file pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredOrders.map((order) => {
              const ch = getChannelStyle(order);
              const ChannelIcon = ch.icon;
              const nextAction = getNextAction(order);

              return (
                <article
                  key={order.id}
                  className={`flex flex-col justify-between rounded-3xl border bg-[#141416] p-5 shadow-xl ${
                    order.order_status === "pending"
                      ? "border-[#DC2626]/70 ring-1 ring-[#DC2626]/30"
                      : "border-white/10"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase ${ch.badge}`}
                        >
                          <ChannelIcon className="h-3.5 w-3.5" />
                          {getServiceLabel(
                            order.service_type,
                            order.table_number
                          )}
                        </span>
                        <h2 className="mt-2 font-[family-name:var(--font-syne)] text-xl font-extrabold text-white">
                          {order.order_number}
                        </h2>
                      </div>

                      <div className="text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(order.created_at).toLocaleTimeString(
                            "fr-FR",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                        <p className="mt-1 text-xs font-extrabold uppercase text-[#F59E0B]">
                          {getOrderStatusLabel(order.order_status)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-2xl border border-white/5 bg-black/25 p-3 text-xs text-zinc-300">
                      <p className="font-bold text-white">
                        {order.customer_name}
                        {order.customer_phone ? ` · ${order.customer_phone}` : ""}
                      </p>
                      {order.service_type === "takeaway" && order.pickup_time && (
                        <p className="mt-0.5 text-amber-300">
                          Retrait : {order.pickup_time}
                        </p>
                      )}
                      {order.service_type === "delivery" && (
                        <p className="mt-0.5 text-amber-300">
                          {order.delivery_address_text}
                          {order.delivery_landmark
                            ? ` — ${order.delivery_landmark}`
                            : ""}
                        </p>
                      )}
                    </div>

                    <ul className="mt-4 space-y-2 border-t border-white/10 pt-3">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-2 text-sm"
                        >
                          <div>
                            <span className="font-extrabold text-[#F59E0B]">
                              {item.quantity}x
                            </span>{" "}
                            <span className="font-bold text-white">
                              {item.product_name}
                            </span>
                            {item.selected_options.length > 0 && (
                              <p className="pl-5 text-xs text-zinc-400">
                                {item.selected_options.join(" · ")}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-xs text-zinc-400">
                            {formatFCFA(item.unit_price_fcfa * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">
                        {order.payment_status !== "paid" &&
                        order.service_type === "dine_in" &&
                        !order.payments?.length
                          ? "Addition ouverte"
                          : getPaymentMethodLabel(order.payment_method)}{" "}
                        ·{" "}
                        <strong className="text-white">
                          {formatFCFA(order.total_fcfa)}
                        </strong>
                      </span>
                      {order.source === "pos" && order.payment_status === "paid" ? (
                        // Encaissée à la caisse : ses paiements sont dans le Z,
                        // on ne la repasse jamais en impayée depuis le KDS.
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Payé (caisse)
                        </span>
                      ) : order.service_type === "dine_in" && order.payment_status !== "paid" ? (
                        // Sur place : on encaisse toute la table (session de
                        // caisse, paiement mixte, monnaie), pas une commande isolée.
                        <Link
                          href="/admin/tables"
                          className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300"
                        >
                          Encaisser la table {order.table_number} →
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void updatePaymentStatus(
                              order.id,
                              order.payment_status === "paid" ? "pending" : "paid"
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            order.payment_status === "paid"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {order.payment_status === "paid" ? "Payé" : "Encaisser"}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {nextAction && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateOrderStatus(order.id, nextAction.next)
                          }
                          className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${nextAction.color}`}
                        >
                          {nextAction.label}
                        </button>
                      )}
                      <Link
                        href={`/suivi/${order.id}`}
                        title="Voir page de suivi client"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-300 hover:border-[#F59E0B]"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
