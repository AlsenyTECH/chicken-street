import { Order, OrderStatus, ServiceType } from "@/types/street-chicken";

// Coordonnées du restaurant Street Chicken (Route des Almadies, Dakar)
export const STREET_CHICKEN_COORDS = {
  lat: 14.7456,
  lng: -17.5142,
  name: "Chicken Street — Almadies, Dakar",
  address: "Route des Almadies, en face de la station Elton, Dakar",
  phone: "+221 77 123 45 67",
  hours: "Tous les jours · 11h00 – 02h00",
};

export function formatFCFA(amount: number): string {
  return `${Math.round(amount).toLocaleString("fr-FR")} FCFA`;
}

/**
 * Distance Haversine en km entre deux coordonnées GPS
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Calcul automatique des frais de livraison à Dakar depuis Street Chicken Almadies
 */
export function calculateDakarDeliveryFee(lat: number, lng: number): {
  distanceKm: number;
  feeFcfa: number;
  zoneLabel: string;
} {
  const distanceKm = haversineDistanceKm(
    STREET_CHICKEN_COORDS.lat,
    STREET_CHICKEN_COORDS.lng,
    lat,
    lng
  );

  if (distanceKm <= 2.5) {
    return { distanceKm, feeFcfa: 500, zoneLabel: "Zone 1 · Almadies / Ngor" };
  }
  if (distanceKm <= 5.5) {
    return {
      distanceKm,
      feeFcfa: 1000,
      zoneLabel: "Zone 2 · Mamelles / Ouakam / Mermoz / Yoff",
    };
  }
  if (distanceKm <= 9.5) {
    return {
      distanceKm,
      feeFcfa: 1500,
      zoneLabel: "Zone 3 · Sacré-Cœur / Fann / Plateau / Liberté",
    };
  }
  return {
    distanceKm,
    feeFcfa: 2000,
    zoneLabel: "Zone 4 · Grand Dakar / Parcelles / Banlieue",
  };
}

export function getServiceLabel(
  serviceType: ServiceType,
  tableNumber?: number | null
): string {
  if (serviceType === "dine_in") {
    return tableNumber ? `SUR PLACE · Table ${tableNumber}` : "SUR PLACE";
  }
  if (serviceType === "takeaway") return "À EMPORTER";
  return "LIVRAISON DAKAR";
}

export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case "pending":
      return "Reçue";
    case "preparing":
      return "En préparation";
    case "ready":
      return "Prête";
    case "delivering":
      return "En route";
    case "completed":
      return "Livrée / Servie";
    case "cancelled":
      return "Annulée";
  }
}

export function getPaymentMethodLabel(method: Order["payment_method"]): string {
  switch (method) {
    case "cash":
      return "Espèces";
    case "wave":
      return "Wave Mobile Money";
    case "orange_money":
      return "Orange Money";
    case "mixed":
      return "Paiement mixte";
  }
}

export function getGoogleMapsNavUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

export function getWazeNavUrl(lat: number, lng: number): string {
  return `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
}

export function getAppleMapsNavUrl(lat: number, lng: number): string {
  return `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
}

export function buildWhatsAppOrderUrl(order: Order): string {
  const rawPhone =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "221771234567";
  const lines = [
    `🍗 *NOUVELLE COMMANDE CHICKEN STREET (${order.order_number})*`,
    `📍 *Canal :* ${getServiceLabel(order.service_type, order.table_number)}`,
    `👤 *Client :* ${order.customer_name}${
      order.customer_phone ? ` (${order.customer_phone})` : ""
    }`,
  ];

  if (order.service_type === "takeaway" && order.pickup_time) {
    lines.push(`🕒 *Retrait souhaité :* ${order.pickup_time}`);
  }

  if (order.service_type === "delivery") {
    lines.push(`🏘️ *Quartier :* ${order.delivery_address_text || "Dakar"}`);
    if (order.delivery_landmark) {
      lines.push(`📌 *Repère :* ${order.delivery_landmark}`);
    }
    if (order.delivery_lat && order.delivery_lng) {
      lines.push(
        `🗺️ *GPS :* https://maps.google.com/?q=${order.delivery_lat},${order.delivery_lng}`
      );
    }
  }

  lines.push("", "*Articles :*");
  for (const item of order.items) {
    const opts =
      item.selected_options.length > 0
        ? ` (${item.selected_options.join(", ")})`
        : "";
    lines.push(
      `• ${item.quantity}x ${item.product_name}${opts} — ${formatFCFA(
        item.unit_price_fcfa * item.quantity
      )}`
    );
  }

  if (order.delivery_fee_fcfa > 0) {
    lines.push(`🛵 *Livraison :* ${formatFCFA(order.delivery_fee_fcfa)}`);
  }

  lines.push(
    `💰 *TOTAL :* ${formatFCFA(order.total_fcfa)}`,
    `💳 *Paiement :* ${getPaymentMethodLabel(order.payment_method)}`
  );

  return `https://wa.me/${rawPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Bipeur audio Web Audio API pour le KDS Cuisine (aucun asset externe requis)
 */
export function playKitchenBeep(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.24);
    });
  } catch {
    // AudioContext bloqué si pas d'interaction utilisateur préalable
  }
}
