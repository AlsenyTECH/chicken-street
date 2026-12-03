import { describe, expect, it } from "vitest";
import {
  buildPosOrder,
  computeDiscountAmount,
  computeTicketTotals,
  computeZReport,
  getOrderPayments,
  isOrderInSession,
  PosLine,
  resolvePaymentMethod,
  settlePayments,
  validateDiscount,
  zReportToCsv,
} from "@/lib/caisse";
import { CashSession, Order } from "@/types/street-chicken";

const lines: PosLine[] = [
  { lineId: "a", productId: "p1", name: "Bucket 10", quantity: 1, unitPriceFcfa: 9500, options: [] },
  { lineId: "b", productId: "p2", name: "Bissap", quantity: 2, unitPriceFcfa: 1000, options: [] },
];

function makeOrder(patch: Partial<Order>): Order {
  return {
    id: "o",
    order_number: "STC-1",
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

const session: CashSession = {
  id: "s1",
  opened_by: "admin",
  closed_by: null,
  opened_at: "2026-12-03T10:00:00.000Z",
  closed_at: null,
  opening_cash_fcfa: 20000,
  expected_cash_fcfa: null,
  counted_cash_fcfa: null,
  total_cash_fcfa: null,
  total_wave_fcfa: null,
  total_om_fcfa: null,
  notes: null,
  status: "open",
};
const now = new Date("2026-12-03T23:00:00.000Z");

describe("ticket et remises", () => {
  it("additionne les lignes sans remise", () => {
    expect(computeTicketTotals(lines, null)).toEqual({
      subtotalFcfa: 11500,
      discountFcfa: 0,
      totalFcfa: 11500,
    });
  });

  it("arrondit une remise en % au FCFA", () => {
    // 10 % de 11 500 = 1 150
    expect(computeDiscountAmount(11500, { type: "percent", value: 10, reason: "Fidèle" })).toBe(1150);
    // 15 % de 1 333 = 199,95 -> 200
    expect(computeDiscountAmount(1333, { type: "percent", value: 15, reason: "Fidèle" })).toBe(200);
  });

  it("ne descend jamais sous zéro", () => {
    expect(computeDiscountAmount(3000, { type: "fixed", value: 5000, reason: "Erreur" })).toBe(3000);
  });

  it("exige un motif", () => {
    expect(validateDiscount({ type: "fixed", value: 500, reason: "  " }, 11500)).toMatch(/motif/);
    expect(validateDiscount({ type: "fixed", value: 500, reason: "Geste commercial" }, 11500)).toBeNull();
  });

  it("refuse les remises incohérentes", () => {
    expect(validateDiscount({ type: "percent", value: 120, reason: "Test" }, 11500)).not.toBeNull();
    expect(validateDiscount({ type: "percent", value: 0, reason: "Test" }, 11500)).not.toBeNull();
    expect(validateDiscount({ type: "fixed", value: 20000, reason: "Test" }, 11500)).not.toBeNull();
    expect(validateDiscount({ type: "fixed", value: 99.5, reason: "Test" }, 11500)).not.toBeNull();
  });
});

describe("encaissement", () => {
  it("accepte un paiement mixte exact (exemple du cahier des charges)", () => {
    const s = settlePayments(8000, [
      { method: "wave", amount_fcfa: 5000 },
      { method: "cash", amount_fcfa: 3000 },
    ]);
    expect(s.ok).toBe(true);
    expect(s.changeFcfa).toBe(0);
    expect(s.recordedPayments).toEqual([
      { method: "cash", amount_fcfa: 3000 },
      { method: "wave", amount_fcfa: 5000 },
    ]);
    expect(resolvePaymentMethod(s.recordedPayments)).toBe("mixed");
  });

  it("rend la monnaie en espèces et n'enregistre que le net", () => {
    const s = settlePayments(7500, [{ method: "cash", amount_fcfa: 10000 }]);
    expect(s.ok).toBe(true);
    expect(s.changeFcfa).toBe(2500);
    expect(s.recordedPayments).toEqual([{ method: "cash", amount_fcfa: 7500 }]);
    expect(resolvePaymentMethod(s.recordedPayments)).toBe("cash");
  });

  it("signale ce qui manque", () => {
    const s = settlePayments(8000, [{ method: "wave", amount_fcfa: 5000 }]);
    expect(s.ok).toBe(false);
    expect(s.remainingFcfa).toBe(3000);
  });

  it("refuse un mobile money supérieur au total", () => {
    const s = settlePayments(8000, [{ method: "orange_money", amount_fcfa: 9000 }]);
    expect(s.ok).toBe(false);
    expect(s.error).toMatch(/mobile money/);
  });

  it("refuse les montants négatifs ou décimaux", () => {
    expect(settlePayments(1000, [{ method: "cash", amount_fcfa: -5 }]).ok).toBe(false);
    expect(settlePayments(1000, [{ method: "cash", amount_fcfa: 1000.5 }]).ok).toBe(false);
  });

  it("n'exige rien pour un ticket à 0 (offert)", () => {
    const s = settlePayments(0, []);
    expect(s.ok).toBe(true);
    expect(s.recordedPayments).toEqual([]);
  });
});

describe("paiements d'une commande", () => {
  it("ignore les commandes annulées ou non payées", () => {
    expect(getOrderPayments(makeOrder({ order_status: "cancelled" }))).toEqual([]);
    expect(getOrderPayments(makeOrder({ payment_status: "pending" }))).toEqual([]);
  });

  it("utilise payment_method pour les anciennes commandes", () => {
    expect(getOrderPayments(makeOrder({ payment_method: "wave", total_fcfa: 4000 }))).toEqual([
      { method: "wave", amount_fcfa: 4000 },
    ]);
  });
});

describe("commande comptoir", () => {
  const ids = { orderId: "stc-1", orderNumber: "STC-1", createdAt: "2026-12-03T12:00:00.000Z" };
  const base = {
    lines: [{ ...lines[0], note: "bien chaud" }, lines[1]],
    serviceType: "takeaway" as const,
    tableNumber: null,
    customerName: "",
    customerPhone: "",
    discount: { type: "fixed" as const, value: 1500, reason: "Geste commercial" },
    tendered: [
      { method: "wave" as const, amount_fcfa: 5000 },
      { method: "cash" as const, amount_fcfa: 10000 },
    ],
    notes: "",
  };

  it("construit une commande payée, envoyée en cuisine", () => {
    const r = buildPosOrder(base, session, ids);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.source).toBe("pos");
    expect(r.order.order_status).toBe("pending");
    expect(r.order.payment_status).toBe("paid");
    expect(r.order.total_fcfa).toBe(10000);
    expect(r.order.discount_fcfa).toBe(1500);
    expect(r.order.discount_reason).toBe("Geste commercial");
    expect(r.order.payment_method).toBe("mixed");
    expect(r.order.cash_session_id).toBe("s1");
    expect(r.settlement.changeFcfa).toBe(5000);
    expect(r.order.payments).toEqual([
      { method: "cash", amount_fcfa: 5000 },
      { method: "wave", amount_fcfa: 5000 },
    ]);
    expect(r.order.items[0].selected_options).toContain("Note : bien chaud");
    expect(r.order.customer_name).toBe("Client Comptoir");
  });

  it("refuse sans caisse ouverte", () => {
    expect(buildPosOrder(base, null, ids).ok).toBe(false);
    expect(buildPosOrder(base, { ...session, status: "closed" }, ids).ok).toBe(false);
  });

  it("refuse un ticket vide, une table manquante ou une remise sans motif", () => {
    expect(buildPosOrder({ ...base, lines: [] }, session, ids).ok).toBe(false);
    expect(buildPosOrder({ ...base, serviceType: "dine_in" }, session, ids).ok).toBe(false);
    expect(
      buildPosOrder({ ...base, discount: { type: "fixed", value: 500, reason: "" } }, session, ids).ok
    ).toBe(false);
  });

  it("refuse un paiement insuffisant", () => {
    const r = buildPosOrder({ ...base, tendered: [{ method: "cash", amount_fcfa: 2000 }] }, session, ids);
    expect(r.ok).toBe(false);
  });
});

describe("Z de caisse", () => {
  it("rattache les commandes à la session", () => {
    expect(isOrderInSession(makeOrder({}), session, now)).toBe(true);
    expect(isOrderInSession(makeOrder({ created_at: "2026-12-03T09:00:00.000Z" }), session, now)).toBe(false);
    expect(isOrderInSession(makeOrder({ cash_session_id: "autre" }), session, now)).toBe(false);
  });

  it("ventile par moyen et calcule l'écart", () => {
    const orders: Order[] = [
      // Comptoir, mixte, avec remise
      makeOrder({
        id: "1",
        source: "pos",
        cash_session_id: "s1",
        payment_method: "mixed",
        total_fcfa: 8000,
        discount_fcfa: 1000,
        payments: [
          { method: "wave", amount_fcfa: 5000 },
          { method: "cash", amount_fcfa: 3000 },
        ],
      }),
      // Site, Orange Money
      makeOrder({ id: "2", payment_method: "orange_money", total_fcfa: 6000 }),
      // Livraison en espèces pas encore reversée
      makeOrder({
        id: "3",
        service_type: "delivery",
        payment_method: "cash",
        payment_status: "pending",
        order_status: "delivering",
        delivery_fee_fcfa: 1000,
        total_fcfa: 7000,
      }),
      // Annulée
      makeOrder({ id: "4", order_status: "cancelled", total_fcfa: 2500 }),
      // Hors session (veille)
      makeOrder({ id: "5", created_at: "2026-12-02T12:00:00.000Z", total_fcfa: 99999 }),
    ];

    const z = computeZReport(session, orders, 22500, now);
    expect(z.ordersCount).toBe(3);
    expect(z.grossSalesFcfa).toBe(21000);
    expect(z.cashFcfa).toBe(3000);
    expect(z.waveFcfa).toBe(5000);
    expect(z.orangeMoneyFcfa).toBe(6000);
    expect(z.deliveryFeesFcfa).toBe(1000);
    expect(z.discountsFcfa).toBe(1000);
    expect(z.discountsCount).toBe(1);
    expect(z.cancelledCount).toBe(1);
    expect(z.cancelledFcfa).toBe(2500);
    expect(z.unpaidFcfa).toBe(7000);
    expect(z.driverCashPendingFcfa).toBe(7000);
    // 20 000 de fond + 3 000 d'espèces = 23 000 attendus ; 22 500 comptés
    expect(z.expectedCashFcfa).toBe(23000);
    expect(z.varianceFcfa).toBe(-500);
  });

  it("laisse l'écart vide tant que rien n'est compté", () => {
    expect(computeZReport(session, [], null, now).varianceFcfa).toBeNull();
  });

  it("exporte un CSV lisible", () => {
    const csv = zReportToCsv(computeZReport(session, [], 20000, now), session);
    expect(csv.split("\n")[0]).toBe("Rubrique;Valeur");
    expect(csv).toContain("Écart (FCFA);0");
  });
});
