import { describe, expect, it } from "vitest";
import {
  allocatePaymentsToOrders,
  buildDefaultTables,
  buildTableUrl,
  computeTableDue,
  getTableOpenOrders,
  getTableStatus,
  settleTable,
  validateTable,
} from "@/lib/tables";
import { buildPosOrder } from "@/lib/caisse";
import { CashSession, Order } from "@/types/street-chicken";

function order(patch: Partial<Order>): Order {
  return {
    id: "o",
    order_number: "STC-1",
    service_type: "dine_in",
    table_number: 5,
    customer_name: "Table 5",
    customer_phone: "",
    delivery_address_text: null,
    delivery_landmark: null,
    delivery_lat: null,
    delivery_lng: null,
    delivery_fee_fcfa: 0,
    payment_method: "cash",
    payment_status: "pending",
    order_status: "pending",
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
  opening_cash_fcfa: 0,
  expected_cash_fcfa: null,
  counted_cash_fcfa: null,
  total_cash_fcfa: null,
  total_wave_fcfa: null,
  total_om_fcfa: null,
  notes: null,
  status: "open",
};

describe("commandes ouvertes d'une table", () => {
  it("garde les commandes sur place non soldées de cette table, de la plus ancienne à la plus récente", () => {
    const orders = [
      order({ id: "b", created_at: "2026-12-03T12:30:00.000Z" }),
      order({ id: "a", created_at: "2026-12-03T12:00:00.000Z" }),
      order({ id: "autre-table", table_number: 6 }),
      order({ id: "emporter", service_type: "takeaway", table_number: null }),
      order({ id: "annulee", order_status: "cancelled" }),
      order({ id: "soldee", payment_status: "paid", order_status: "completed" }),
      order({
        id: "payee-en-cuisine",
        payment_status: "paid",
        order_status: "preparing",
        created_at: "2026-12-03T13:00:00.000Z",
      }),
    ];
    expect(getTableOpenOrders(orders, 5).map((o) => o.id)).toEqual(["a", "b", "payee-en-cuisine"]);
  });
});

describe("statut d'une table", () => {
  it("libre sans commande ouverte", () => {
    expect(getTableStatus([])).toBe("free");
  });
  it("prête dès qu'une commande est prête, même si une autre cuit encore", () => {
    expect(getTableStatus([order({ order_status: "preparing" }), order({ order_status: "ready" })])).toBe("ready");
  });
  it("occupée tant qu'une commande est en cuisine", () => {
    expect(getTableStatus([order({ order_status: "pending" })])).toBe("occupied");
  });
  it("à encaisser quand tout est servi mais pas payé", () => {
    expect(getTableStatus([order({ order_status: "completed" })])).toBe("billing");
  });
});

describe("addition", () => {
  it("additionne uniquement l'impayé", () => {
    expect(
      computeTableDue([order({ total_fcfa: 4000 }), order({ total_fcfa: 3000, payment_status: "paid" })])
    ).toBe(4000);
  });

  it("répartit un paiement mixte sur plusieurs commandes, chaque commande au centime près", () => {
    const alloc = allocatePaymentsToOrders(
      [
        { id: "a", total_fcfa: 5000 },
        { id: "b", total_fcfa: 3000 },
      ],
      [
        { method: "wave", amount_fcfa: 6000 },
        { method: "cash", amount_fcfa: 2000 },
      ]
    );
    expect(alloc).toEqual({
      a: [
        { method: "cash", amount_fcfa: 2000 },
        { method: "wave", amount_fcfa: 3000 },
      ],
      b: [{ method: "wave", amount_fcfa: 3000 }],
    });
  });

  it("refuse une répartition dont les sommes ne correspondent pas", () => {
    expect(allocatePaymentsToOrders([{ id: "a", total_fcfa: 5000 }], [{ method: "cash", amount_fcfa: 4000 }])).toBeNull();
  });

  it("encaisse une table : monnaie rendue, chaque commande mise à jour", () => {
    const open = [
      order({ id: "a", total_fcfa: 5000, order_status: "completed" }),
      order({ id: "b", total_fcfa: 3000, order_status: "completed" }),
      order({ id: "deja-payee", total_fcfa: 9999, payment_status: "paid", order_status: "ready" }),
    ];
    const r = settleTable(open, [{ method: "cash", amount_fcfa: 10000 }], session);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dueFcfa).toBe(8000);
    expect(r.settlement.changeFcfa).toBe(2000);
    expect(r.updates).toEqual([
      { orderId: "a", payments: [{ method: "cash", amount_fcfa: 5000 }], payment_method: "cash" },
      { orderId: "b", payments: [{ method: "cash", amount_fcfa: 3000 }], payment_method: "cash" },
    ]);
  });

  it("refuse sans caisse ouverte, sans impayé ou avec un paiement insuffisant", () => {
    const open = [order({ total_fcfa: 5000 })];
    expect(settleTable(open, [{ method: "cash", amount_fcfa: 5000 }], null).ok).toBe(false);
    expect(settleTable([order({ payment_status: "paid" })], [], session).ok).toBe(false);
    expect(settleTable(open, [{ method: "cash", amount_fcfa: 1000 }], session).ok).toBe(false);
  });
});

describe("addition ouverte depuis la caisse", () => {
  const ids = { orderId: "stc-9", orderNumber: "STC-9", createdAt: "2026-12-03T12:00:00.000Z" };
  const line = { lineId: "l", productId: "p", name: "Bucket", quantity: 1, unitPriceFcfa: 9500, options: [] };

  it("envoie en cuisine sans encaisser, pour une table", () => {
    const r = buildPosOrder(
      {
        lines: [line],
        serviceType: "dine_in",
        tableNumber: 7,
        customerName: "",
        customerPhone: "",
        discount: null,
        tendered: [],
        notes: "",
        deferPayment: true,
      },
      session,
      ids
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.payment_status).toBe("pending");
    expect(r.order.payments).toEqual([]);
    expect(r.order.order_status).toBe("pending");
    expect(r.order.table_number).toBe(7);
  });

  it("refuse l'addition ouverte pour une vente à emporter", () => {
    const r = buildPosOrder(
      {
        lines: [line],
        serviceType: "takeaway",
        tableNumber: null,
        customerName: "",
        customerPhone: "",
        discount: null,
        tendered: [],
        notes: "",
        deferPayment: true,
      },
      session,
      ids
    );
    expect(r.ok).toBe(false);
  });
});

describe("configuration de la salle", () => {
  it("plan par défaut : 12 tables en salle, 8 en terrasse", () => {
    const t = buildDefaultTables();
    expect(t).toHaveLength(20);
    expect(t.filter((x) => x.zone === "Salle intérieure")).toHaveLength(12);
    expect(t[19].zone).toBe("Terrasse Almadies");
  });

  it("refuse un numéro en double ou une capacité absurde", () => {
    const t = buildDefaultTables();
    expect(validateTable({ ...t[0], id: "new" }, t)).toMatch(/existe déjà/);
    expect(validateTable({ ...t[0], capacity: 0 }, t)).not.toBeNull();
    expect(validateTable(t[0], t)).toBeNull();
  });

  it("construit le lien du QR code", () => {
    expect(buildTableUrl("https://chickenstreet.sn/", 12)).toBe("https://chickenstreet.sn/?table=12");
  });
});
