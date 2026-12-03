"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Truck,
} from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useStreetChickenStore } from "@/lib/store";
import {
  formatFCFA,
  getAppleMapsNavUrl,
  getGoogleMapsNavUrl,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getWazeNavUrl,
  STREET_CHICKEN_COORDS,
} from "@/lib/utils";

const DakarMapInner = dynamic(() => import("@/components/DakarMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-80 w-full items-center justify-center rounded-2xl border border-white/10 bg-[#141416] text-xs text-zinc-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#F59E0B]" />
      Chargement de la carte des livraisons Dakar...
    </div>
  ),
});

export default function AdminLivraisonsPage() {
  const { orders, updateOrderStatus, updatePaymentStatus } =
    useStreetChickenStore();

  const deliveryOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.service_type === "delivery" && o.order_status !== "cancelled"
      ),
    [orders]
  );

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const activeOrder =
    deliveryOrders.find((o) => o.id === selectedOrderId) ||
    deliveryOrders.find((o) => o.order_status !== "completed") ||
    deliveryOrders[0] ||
    null;

  const mapPins = useMemo(
    () =>
      deliveryOrders
        .filter((o) => o.delivery_lat && o.delivery_lng)
        .map((o) => ({
          id: o.id,
          lat: o.delivery_lat as number,
          lng: o.delivery_lng as number,
          label: `${o.order_number} · ${o.customer_name}`,
          detail: `${o.delivery_address_text || "Dakar"} (${getOrderStatusLabel(
            o.order_status
          )})`,
        })),
    [deliveryOrders]
  );

  const focusLat = activeOrder?.delivery_lat || STREET_CHICKEN_COORDS.lat;
  const focusLng = activeOrder?.delivery_lng || STREET_CHICKEN_COORDS.lng;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
            Interface Livreur Dakar
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Position GPS exacte du client, appel direct et lancement
            d&apos;itinéraire Google Maps / Waze / Apple Plans.
          </p>
        </div>

        {deliveryOrders.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-[#141416] p-10 text-center">
            <Truck className="mx-auto h-10 w-10 text-zinc-500" />
            <p className="mt-3 text-sm font-bold text-zinc-300">
              Aucune livraison enregistrée pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              {deliveryOrders.map((order) => {
                const isSelected = activeOrder?.id === order.id;
                const cleanPhone = order.customer_phone.replace(/[^\d+]/g, "");
                const hasCoords = Boolean(
                  order.delivery_lat && order.delivery_lng
                );

                return (
                  <article
                    key={order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                    className={`cursor-pointer rounded-3xl border p-5 transition ${
                      isSelected
                        ? "border-[#F59E0B] bg-[#141416] shadow-xl shadow-amber-600/10"
                        : "border-white/10 bg-[#141416]/70 hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
                          {order.order_number}
                        </span>
                        <p className="text-sm font-bold text-zinc-200">
                          {order.customer_name}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase ${
                          order.order_status === "completed"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : order.order_status === "delivering"
                            ? "bg-sky-500/20 text-sky-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {getOrderStatusLabel(order.order_status)}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 rounded-2xl bg-black/30 p-3 text-xs text-zinc-300">
                      <p className="flex items-center gap-1.5 font-bold text-amber-300">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {order.delivery_address_text || "Dakar"}
                      </p>
                      {order.delivery_landmark && (
                        <p className="text-zinc-300">
                          Repère : {order.delivery_landmark}
                        </p>
                      )}
                      {hasCoords && (
                        <p className="font-mono text-[11px] text-zinc-500">
                          GPS : {order.delivery_lat?.toFixed(5)},{" "}
                          {order.delivery_lng?.toFixed(5)}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-zinc-400">
                        {getPaymentMethodLabel(order.payment_method)} ·{" "}
                        <strong className="text-white">
                          {formatFCFA(order.total_fcfa)}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void updatePaymentStatus(
                            order.id,
                            order.payment_status === "paid" ? "pending" : "paid"
                          );
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${
                          order.payment_status === "paid"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {order.payment_status === "paid"
                          ? "Payé"
                          : "À encaisser"}
                      </button>
                    </div>

                    <div
                      className="mt-4 flex flex-wrap gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={`tel:${cleanPhone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:border-[#F59E0B]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#F59E0B]" />
                        Appeler
                      </a>
                      <a
                        href={`https://wa.me/${cleanPhone.replace("+", "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-[#25D366]/15 px-3 py-2 text-xs font-bold text-emerald-300"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>

                      {hasCoords && (
                        <a
                          href={getGoogleMapsNavUrl(
                            order.delivery_lat as number,
                            order.delivery_lng as number
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] px-3.5 py-2 text-xs font-extrabold text-white shadow"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Ouvrir l&apos;itinéraire GPS
                        </a>
                      )}
                    </div>

                    {order.order_status !== "completed" && (
                      <div
                        className="mt-2.5 flex gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {order.order_status !== "delivering" && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateOrderStatus(order.id, "delivering")
                            }
                            className="flex-1 rounded-xl bg-sky-500/20 border border-sky-500/40 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500 hover:text-white"
                          >
                            Démarrer la course
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void updateOrderStatus(order.id, "completed")
                          }
                          className="flex-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500 hover:text-white"
                        >
                          Marquer Livrée ✓
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="sticky top-24 rounded-3xl border border-white/10 bg-[#141416] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
                      Carte GPS ·{" "}
                      {activeOrder
                        ? `${activeOrder.order_number} (${activeOrder.customer_name})`
                        : "Dakar"}
                    </h2>
                    <p className="text-xs text-zinc-400">
                      🍗 Départ : Street Chicken Almadies · 📍 Destination client
                    </p>
                  </div>

                  {activeOrder?.delivery_lat && activeOrder?.delivery_lng && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={getGoogleMapsNavUrl(
                          activeOrder.delivery_lat,
                          activeOrder.delivery_lng
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-extrabold text-black"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Google Maps
                      </a>
                      <a
                        href={getWazeNavUrl(
                          activeOrder.delivery_lat,
                          activeOrder.delivery_lng
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:border-[#F59E0B]"
                      >
                        Waze
                      </a>
                      <a
                        href={getAppleMapsNavUrl(
                          activeOrder.delivery_lat,
                          activeOrder.delivery_lng
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:border-[#F59E0B]"
                      >
                        Apple Plans
                      </a>
                    </div>
                  )}
                </div>

                <DakarMapInner
                  lat={focusLat}
                  lng={focusLng}
                  extraPins={mapPins}
                  interactive={false}
                  heightClass="h-[460px]"
                  onChangeCoords={(lat, lng) => {
                    const matched = deliveryOrders.find(
                      (o) => o.delivery_lat === lat && o.delivery_lng === lng
                    );
                    if (matched) setSelectedOrderId(matched.id);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
