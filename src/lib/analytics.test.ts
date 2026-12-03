import { describe, expect, it } from "vitest";
import {
  computeChannelBreakdown,
  computeDashboard,
  computeDeliveryTime,
  computeEvolution,
  computeHourlyTraffic,
  computeKpis,
  computePaymentBreakdown,
  computePeriod,
  computePrepTime,
  computeSourceBreakdown,
  computeTopProducts,
  dakarDateKey,
  formatRangeLabel,
  getDakarParts,
  niceAxisMax,
  rangeDayCount,
} from "@/lib/analytics";
import { Order, OrderItem } from "@/types/street-chicken";

let seq = 0;
function makeOrder(patch: Partial<Order>): Order {
  seq += 1;
  return {
    id: `o${seq}`,
    order_number: `STC-${seq}`,
    service_type: "takeaway",
    table_number: null,
    customer_name: "Client",
    customer_phone: "",
    delivery_address_text: null,
    delivery_landmark: null,
    delivery_lat: null,
    delivery_lng: null,
    delivery_fee_fcfa: 0,
    payment_method: "cash",
    payment_status: "paid",
    order_status: "completed",
    total_fcfa: 5000,
    created_at: "2026-12-03T12:00:00.000Z",
    items: [],
    ...patch,
  };
}

function item(name: string, quantity: number, unit: number): OrderItem {
  return {
    id: `${name}-${quantity}`,
    order_id: "o",
    product_id: null,
    product_name: name,
    quantity,
    unit_price_fcfa: unit,
    selected_options: [],
  };
}

describe("fuseau de Dakar", () => {
  it("lit l'heure locale (UTC+0, sans heure d'été)", () => {
    expect(getDakarParts(new Date("2026-07-15T23:30:00Z"))).toEqual({
      year: 2026,
      month: 7,
      day: 15,
      hour: 23,
    });
    expect(getDakarParts(new Date("2026-12-04T00:10:00Z")).hour).toBe(0);
    expect(dakarDateKey(new Date("2026-03-05T08:00:00Z"))).toBe("2026-03-05");
  });
});

describe("computePeriod", () => {
  const now = new Date("2026-12-03T15:42:00Z");

  it("aujourd'hui : de minuit à minuit, précédente = la veille", () => {
    const r = computePeriod("today", now);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.range).toEqual({
      fromIso: "2026-12-03T00:00:00.000Z",
      toIso: "2026-12-04T00:00:00.000Z",
    });
    expect(r.previous).toEqual({
      fromIso: "2026-12-02T00:00:00.000Z",
      toIso: "2026-12-03T00:00:00.000Z",
    });
  });

  it("7 derniers jours : aujourd'hui inclus, à cheval sur deux mois", () => {
    const r = computePeriod("last7", new Date("2026-03-02T10:00:00Z"));
    if (!r.ok) throw new Error(r.error);
    // 2026 n'est pas bissextile : 24 février -> 2 mars inclus = 7 jours
    expect(r.range.fromIso).toBe("2026-02-24T00:00:00.000Z");
    expect(r.range.toIso).toBe("2026-03-03T00:00:00.000Z");
    expect(rangeDayCount(r.range)).toBe(7);
    expect(r.previous.fromIso).toBe("2026-02-17T00:00:00.000Z");
    expect(r.previous.toIso).toBe("2026-02-24T00:00:00.000Z");
  });

  it("ce mois : du 1er à la fin d'aujourd'hui, même le 31 décembre", () => {
    const r = computePeriod("month", new Date("2026-12-31T23:59:00Z"));
    if (!r.ok) throw new Error(r.error);
    expect(r.range.fromIso).toBe("2026-12-01T00:00:00.000Z");
    // fin de mois et d'année : la borne exclue est le 1er janvier suivant
    expect(r.range.toIso).toBe("2027-01-01T00:00:00.000Z");
    expect(rangeDayCount(r.range)).toBe(31);
    expect(r.previous.fromIso).toBe("2026-10-31T00:00:00.000Z");
    expect(r.previous.toIso).toBe("2026-12-01T00:00:00.000Z");
  });

  it("ce mois le 1er : un seul jour, comparé à la veille", () => {
    const r = computePeriod("month", new Date("2026-03-01T09:00:00Z"));
    if (!r.ok) throw new Error(r.error);
    expect(r.range).toEqual({
      fromIso: "2026-03-01T00:00:00.000Z",
      toIso: "2026-03-02T00:00:00.000Z",
    });
    expect(r.previous.fromIso).toBe("2026-02-28T00:00:00.000Z");
  });

  it("plage personnalisée : le dernier jour est inclus en entier", () => {
    const r = computePeriod("custom", now, { from: "2026-11-28", to: "2026-11-30" });
    if (!r.ok) throw new Error(r.error);
    expect(r.range).toEqual({
      fromIso: "2026-11-28T00:00:00.000Z",
      toIso: "2026-12-01T00:00:00.000Z",
    });
    expect(rangeDayCount(r.range)).toBe(3);
    expect(r.previous).toEqual({
      fromIso: "2026-11-25T00:00:00.000Z",
      toIso: "2026-11-28T00:00:00.000Z",
    });
    expect(formatRangeLabel(r.range)).toBe("du 28/11/2026 au 30/11/2026");
  });

  it("plage personnalisée d'un seul jour", () => {
    const r = computePeriod("custom", now, { from: "2026-12-01", to: "2026-12-01" });
    if (!r.ok) throw new Error(r.error);
    expect(rangeDayCount(r.range)).toBe(1);
    expect(formatRangeLabel(r.range)).toBe("01/12/2026");
  });

  it("refuse une plage inversée ou une date invalide", () => {
    expect(computePeriod("custom", now, { from: "2026-12-05", to: "2026-12-01" }).ok).toBe(false);
    expect(computePeriod("custom", now, { from: "2026-02-31", to: "2026-03-01" }).ok).toBe(false);
    expect(computePeriod("custom", now, { from: "", to: "2026-03-01" }).ok).toBe(false);
    expect(computePeriod("custom", now).ok).toBe(false);
  });
});

describe("computeEvolution", () => {
  it("calcule le pourcentage", () => {
    expect(computeEvolution(15000, 10000)).toBe(50);
    expect(computeEvolution(5000, 10000)).toBe(-50);
    expect(computeEvolution(0, 10000)).toBe(-100);
  });
  it("renvoie null si la période précédente vaut 0", () => {
    expect(computeEvolution(10000, 0)).toBeNull();
    expect(computeEvolution(0, 0)).toBeNull();
  });
});

describe("computeKpis", () => {
  it("panier moyen à 0 sans commande", () => {
    expect(computeKpis([])).toEqual({
      revenueFcfa: 0,
      orderCount: 0,
      averageBasketFcfa: 0,
      collectedFcfa: 0,
      cancelledCount: 0,
      cancelledFcfa: 0,
    });
  });

  it("exclut les annulées du CA et les compte à part", () => {
    const k = computeKpis([
      makeOrder({ total_fcfa: 6000 }),
      makeOrder({ total_fcfa: 4001, payment_status: "pending", order_status: "preparing" }),
      makeOrder({ total_fcfa: 9000, order_status: "cancelled" }),
    ]);
    expect(k.revenueFcfa).toBe(10001);
    expect(k.orderCount).toBe(2);
    expect(k.averageBasketFcfa).toBe(5001); // 5000,5 arrondi
    expect(k.collectedFcfa).toBe(6000); // la commande en attente n'est pas encaissée
    expect(k.cancelledCount).toBe(1);
    expect(k.cancelledFcfa).toBe(9000);
  });

  it("encaissé : tient compte du paiement mixte détaillé", () => {
    const k = computeKpis([
      makeOrder({
        total_fcfa: 7200,
        payment_method: "mixed",
        payments: [
          { method: "wave", amount_fcfa: 2000 },
          { method: "cash", amount_fcfa: 5200 },
        ],
      }),
    ]);
    expect(k.collectedFcfa).toBe(7200);
  });
});

describe("répartitions", () => {
  const orders = [
    makeOrder({ service_type: "dine_in", total_fcfa: 6000, source: "pos" }),
    makeOrder({ service_type: "delivery", total_fcfa: 3000 }), // source absente = online
    makeOrder({ service_type: "delivery", total_fcfa: 1000, source: "online" }),
    makeOrder({ service_type: "takeaway", total_fcfa: 5000, order_status: "cancelled" }),
  ];

  it("par canal, ordre fixe, annulées exclues", () => {
    const parts = computeChannelBreakdown(orders);
    expect(parts.map((p) => [p.key, p.amountFcfa, p.count])).toEqual([
      ["dine_in", 6000, 1],
      ["takeaway", 0, 0],
      ["delivery", 4000, 2],
    ]);
    expect(parts[0].share).toBeCloseTo(0.6);
    expect(parts[2].share).toBeCloseTo(0.4);
  });

  it("par origine : source absente = site client", () => {
    const parts = computeSourceBreakdown(orders);
    expect(parts.map((p) => [p.key, p.amountFcfa, p.count])).toEqual([
      ["online", 4000, 2],
      ["pos", 6000, 1],
    ]);
  });

  it("parts nulles quand il n'y a rien", () => {
    expect(computeChannelBreakdown([]).every((p) => p.share === 0)).toBe(true);
  });

  it("par moyen de paiement, avec la part non encaissée", () => {
    const parts = computePaymentBreakdown([
      makeOrder({ total_fcfa: 3000, payment_method: "wave" }),
      makeOrder({ total_fcfa: 2000, payment_method: "orange_money" }),
      makeOrder({
        total_fcfa: 7200,
        payment_method: "mixed",
        payments: [
          { method: "wave", amount_fcfa: 2000 },
          { method: "cash", amount_fcfa: 5200 },
        ],
      }),
      makeOrder({ total_fcfa: 4000, payment_status: "pending", order_status: "delivering" }),
      makeOrder({ total_fcfa: 8000, payment_method: "cash", order_status: "cancelled" }),
    ]);
    expect(parts.map((p) => [p.key, p.amountFcfa, p.count])).toEqual([
      ["cash", 5200, 1],
      ["wave", 5000, 2],
      ["orange_money", 2000, 1],
      ["unpaid", 4000, null],
    ]);
    expect(parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1);
  });
});

describe("computeTopProducts", () => {
  it("cumule par nom, trie par quantité puis CA puis nom", () => {
    const orders = [
      makeOrder({ items: [item("Bucket 10", 2, 9500), item("Bissap", 3, 1000)] }),
      makeOrder({ items: [item("Naan", 3, 1500), item("Bucket 10", 1, 9500)] }),
      makeOrder({ items: [item("Attiéké", 3, 1500)] }), // égalité parfaite avec Naan
      makeOrder({ items: [item("Bucket 10", 50, 9500)], order_status: "cancelled" }),
    ];
    const top = computeTopProducts(orders);
    expect(top.map((p) => [p.name, p.quantity, p.revenueFcfa])).toEqual([
      ["Bucket 10", 3, 28500],
      ["Attiéké", 3, 4500], // égal à Naan : départagé par le nom
      ["Naan", 3, 4500],
      ["Bissap", 3, 3000],
    ]);
  });

  it("trie par CA sur demande", () => {
    const orders = [
      makeOrder({ items: [item("Bissap", 10, 1000), item("Bucket 10", 1, 9500)] }),
    ];
    expect(computeTopProducts(orders, 10, "revenue").map((p) => p.name)).toEqual([
      "Bissap",
      "Bucket 10",
    ]);
    expect(computeTopProducts(orders, 10, "quantity")[0].name).toBe("Bissap");
  });

  it("limite à 10 plats", () => {
    const items = Array.from({ length: 12 }, (_, i) => item(`Plat ${String(i).padStart(2, "0")}`, i + 1, 1000));
    const top = computeTopProducts([makeOrder({ items })]);
    expect(top).toHaveLength(10);
    expect(top[0].name).toBe("Plat 11");
    expect(top[9].name).toBe("Plat 02");
  });
});

describe("computeHourlyTraffic", () => {
  it("24 créneaux en heure de Dakar, axe démarrant à 6h, pics signalés", () => {
    const slots = computeHourlyTraffic([
      makeOrder({ created_at: "2026-12-03T12:15:00Z", total_fcfa: 5000 }),
      makeOrder({ created_at: "2026-12-03T12:50:00Z", total_fcfa: 3000 }),
      makeOrder({ created_at: "2026-12-03T23:59:00Z", total_fcfa: 2000 }),
      makeOrder({ created_at: "2026-12-04T00:30:00Z", total_fcfa: 4000 }),
      makeOrder({ created_at: "2026-12-03T12:30:00Z", order_status: "cancelled" }),
    ]);
    expect(slots).toHaveLength(24);
    expect(slots[0].hour).toBe(6);
    expect(slots[23].hour).toBe(5);
    const byHour = new Map(slots.map((s) => [s.hour, s]));
    expect(byHour.get(12)).toMatchObject({ orders: 2, revenueFcfa: 8000, isPeak: true, label: "12h" });
    expect(byHour.get(23)).toMatchObject({ orders: 1, revenueFcfa: 2000, isPeak: true });
    expect(byHour.get(0)).toMatchObject({ orders: 1, revenueFcfa: 4000, isPeak: true, label: "00h" });
    expect(byHour.get(1)?.isPeak).toBe(false);
    expect(byHour.get(16)).toMatchObject({ orders: 0, isPeak: false });
    expect(slots.reduce((s, x) => s + x.orders, 0)).toBe(4);
  });
});

describe("temps moyens", () => {
  it("préparation : ignore les valeurs manquantes, négatives et les annulées", () => {
    const stat = computePrepTime([
      makeOrder({ created_at: "2026-12-03T12:00:00Z", ready_at: "2026-12-03T12:10:00Z" }),
      makeOrder({ created_at: "2026-12-03T12:00:00Z", ready_at: "2026-12-03T12:20:00Z" }),
      makeOrder({ created_at: "2026-12-03T12:00:00Z", ready_at: null }),
      makeOrder({ created_at: "2026-12-03T12:00:00Z" }),
      makeOrder({ created_at: "2026-12-03T12:00:00Z", ready_at: "2026-12-03T11:50:00Z" }),
      makeOrder({ created_at: "2026-12-03T12:00:00Z", ready_at: "pas une date" }),
      makeOrder({
        created_at: "2026-12-03T12:00:00Z",
        ready_at: "2026-12-03T14:00:00Z",
        order_status: "cancelled",
      }),
    ]);
    expect(stat).toEqual({ averageMinutes: 15, samples: 2 });
  });

  it("livraison : commandes en livraison seulement", () => {
    const stat = computeDeliveryTime([
      makeOrder({
        service_type: "delivery",
        ready_at: "2026-12-03T12:00:00Z",
        completed_at: "2026-12-03T12:30:00Z",
      }),
      makeOrder({
        service_type: "takeaway",
        ready_at: "2026-12-03T12:00:00Z",
        completed_at: "2026-12-03T13:30:00Z",
      }),
      makeOrder({ service_type: "delivery", ready_at: "2026-12-03T12:00:00Z", completed_at: null }),
      makeOrder({
        service_type: "delivery",
        ready_at: "2026-12-03T12:00:00Z",
        completed_at: "2026-12-03T11:00:00Z",
      }),
    ]);
    expect(stat).toEqual({ averageMinutes: 30, samples: 1 });
  });

  it("null sans échantillon", () => {
    expect(computePrepTime([])).toEqual({ averageMinutes: null, samples: 0 });
  });
});

describe("computeDashboard", () => {
  it("assemble les KPI et les évolutions", () => {
    const d = computeDashboard(
      [makeOrder({ total_fcfa: 15000 })],
      [makeOrder({ total_fcfa: 5000 }), makeOrder({ total_fcfa: 5000 })]
    );
    expect(d.revenueEvolution).toBe(50);
    expect(d.orderCountEvolution).toBe(-50);
    expect(d.averageBasketEvolution).toBe(200);
    expect(computeDashboard([makeOrder({})], []).revenueEvolution).toBeNull();
  });
});

describe("niceAxisMax", () => {
  it("arrondit au-dessus vers une valeur ronde", () => {
    expect(niceAxisMax(0)).toBe(2);
    expect(niceAxisMax(1)).toBe(2);
    expect(niceAxisMax(3)).toBe(5);
    expect(niceAxisMax(7)).toBe(10);
    expect(niceAxisMax(10)).toBe(10);
    expect(niceAxisMax(11)).toBe(20);
    expect(niceAxisMax(23000)).toBe(25000);
    expect(niceAxisMax(140000)).toBe(200000);
  });
});
