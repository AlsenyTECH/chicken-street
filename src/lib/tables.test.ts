import { describe, expect, it } from "vitest";
import {
  allocatePaymentsToOrders,
  buildDefaultTables,
  buildFloorPlan,
  buildTableUrl,
  countTablesByStatus,
  formatElapsed,
  getElapsedMinutes,
  nextTableNumber,
  normalizeSiteOrigin,
  OFF_PLAN_ZONE,
  parseTableParam,
  summarizeTableBill,
  computeTableDue,
  getTableOpenOrders,
  getTableStatus,
  settleTable,
  validateTable,
} from "@/lib/tables";
import { buildPosOrder } from "@/lib/caisse";
import { CashSession, Order, OrderItem, RestaurantTable } from "@/types/street-chicken";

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

// ---------------------------------------------------------------------------
// Plan de salle, addition récapitulative, utilitaires
// ---------------------------------------------------------------------------

function item(patch: Partial<OrderItem>): OrderItem {
  return {
    id: "i",
    order_id: "o",
    product_id: "p",
    product_name: "Naan Poulet",
    quantity: 1,
    unit_price_fcfa: 3000,
    selected_options: [],
    ...patch,
  };
}

function table(n: number, zone: string, patch: Partial<RestaurantTable> = {}): RestaurantTable {
  return { id: `t${n}`, table_number: n, label: `Table ${n}`, zone, capacity: 4, is_active: true, ...patch };
}

describe("durée écoulée", () => {
  const now = Date.parse("2026-12-03T13:05:30.000Z");
  it("compte les minutes entières depuis la première commande", () => {
    expect(getElapsedMinutes("2026-12-03T12:00:00.000Z", now)).toBe(65);
  });
  it("ne renvoie jamais une durée négative (horloges décalées) ni NaN", () => {
    expect(getElapsedMinutes("2026-12-03T14:00:00.000Z", now)).toBe(0);
    expect(getElapsedMinutes("pas une date", now)).toBe(0);
  });
  it("affiche la durée lisiblement", () => {
    expect(formatElapsed(0)).toBe("à l'instant");
    expect(formatElapsed(12)).toBe("12 min");
    expect(formatElapsed(60)).toBe("1 h");
    expect(formatElapsed(65)).toBe("1 h 05");
    expect(formatElapsed(134)).toBe("2 h 14");
  });
});

describe("compteurs par statut", () => {
  it("compte chaque statut, zéro pour les absents", () => {
    expect(countTablesByStatus(["free", "free", "ready", "billing"])).toEqual({
      free: 2,
      occupied: 0,
      ready: 1,
      billing: 1,
    });
  });
});

describe("plan de salle", () => {
  const tables = [
    table(13, "Terrasse"),
    table(1, "Salle"),
    table(2, "Salle"),
    table(14, "Terrasse", { is_active: false }),
  ];

  it("groupe les tables actives par zone, zones dans l'ordre des numéros", () => {
    const plan = buildFloorPlan(tables, []);
    expect(plan.zones.map((z) => z.zone)).toEqual(["Salle", "Terrasse"]);
    expect(plan.zones[0].tables.map((t) => t.table.table_number)).toEqual([1, 2]);
    expect(plan.zones[1].tables.map((t) => t.table.table_number)).toEqual([13]);
    expect(plan.counts).toEqual({ free: 3, occupied: 0, ready: 0, billing: 0 });
  });

  it("calcule statut, dû et heure de première commande de chaque table", () => {
    const orders = [
      order({ id: "a", table_number: 1, order_status: "preparing", total_fcfa: 4000, created_at: "2026-12-03T12:10:00.000Z" }),
      order({ id: "b", table_number: 1, order_status: "pending", total_fcfa: 2000, created_at: "2026-12-03T12:00:00.000Z" }),
      order({ id: "c", table_number: 2, order_status: "completed", total_fcfa: 3500 }),
    ];
    const plan = buildFloorPlan(tables, orders);
    const [t1, t2] = plan.zones[0].tables;
    expect(t1.status).toBe("occupied");
    expect(t1.dueFcfa).toBe(6000);
    expect(t1.openOrders).toHaveLength(2);
    expect(t1.firstOrderAt).toBe("2026-12-03T12:00:00.000Z");
    expect(t2.status).toBe("billing");
    expect(plan.counts).toEqual({ free: 1, occupied: 1, ready: 0, billing: 1 });
  });

  it("place dans « Hors plan » les commandes ouvertes d'une table inconnue ou désactivée", () => {
    const orders = [
      order({ id: "x", table_number: 14, order_status: "ready" }),
      order({ id: "y", table_number: 99 }),
      // Table inconnue mais soldée : n'apparaît pas
      order({ id: "z", table_number: 50, payment_status: "paid", order_status: "completed" }),
    ];
    const plan = buildFloorPlan(tables, orders);
    const off = plan.zones.find((z) => z.zone === OFF_PLAN_ZONE);
    expect(off?.tables.map((t) => t.table.table_number)).toEqual([14, 99]);
    expect(off?.tables.every((t) => t.isOffPlan)).toBe(true);
    expect(off?.tables[1].table.label).toBe("Table 99");
    expect(plan.counts.ready).toBe(1);
    expect(plan.counts.occupied).toBe(1);
  });
});

describe("addition récapitulative", () => {
  const orders = [
    order({
      id: "a",
      order_number: "STC-1",
      total_fcfa: 8000,
      payment_status: "paid",
      payments: [
        { method: "cash", amount_fcfa: 6000 },
        { method: "wave", amount_fcfa: 2000 },
      ],
      items: [
        item({ id: "1", quantity: 2, selected_options: ["Sauce piquante"] }),
        item({ id: "2", product_name: "Bissap", unit_price_fcfa: 1000, quantity: 2 }),
      ],
    }),
    order({
      id: "b",
      order_number: "STC-2",
      total_fcfa: 2700,
      discount_fcfa: 300,
      payment_status: "paid",
      payment_method: "orange_money",
      items: [
        // Même plat, mêmes options : fusionné ; la note cuisine n'apparaît pas
        item({ id: "3", quantity: 1, selected_options: ["Sauce piquante", "Note : sans oignon"] }),
      ],
    }),
  ];

  it("fusionne les lignes identiques et retire les notes cuisine", () => {
    const bill = summarizeTableBill(orders);
    expect(bill.lines).toHaveLength(2);
    expect(bill.lines[0]).toMatchObject({ name: "Naan Poulet", quantity: 3, totalFcfa: 9000, options: ["Sauce piquante"] });
    expect(bill.lines[1]).toMatchObject({ name: "Bissap", quantity: 2, totalFcfa: 2000 });
  });

  it("donne sous-total, remises, total et encaissements cumulés", () => {
    const bill = summarizeTableBill(orders);
    expect(bill.orderNumbers).toEqual(["STC-1", "STC-2"]);
    expect(bill.itemsSubtotalFcfa).toBe(11000);
    expect(bill.discountFcfa).toBe(300);
    expect(bill.totalFcfa).toBe(10700);
    expect(bill.itemsSubtotalFcfa - bill.discountFcfa).toBe(bill.totalFcfa);
    expect(bill.payments).toEqual([
      { method: "cash", amount_fcfa: 6000 },
      { method: "wave", amount_fcfa: 2000 },
      { method: "orange_money", amount_fcfa: 2700 },
    ]);
  });

  it("garde séparés deux mêmes plats avec des options différentes", () => {
    const bill = summarizeTableBill([
      order({ items: [item({ id: "1", selected_options: ["Sauce piquante"] }), item({ id: "2" })] }),
    ]);
    expect(bill.lines).toHaveLength(2);
    expect(bill.payments).toEqual([]); // commande non payée : rien d'encaissé
  });
});

describe("utilitaires des tables", () => {
  it("propose le numéro suivant pour une nouvelle table", () => {
    expect(nextTableNumber([])).toBe(1);
    expect(nextTableNumber([table(3, "Salle"), table(12, "Salle")])).toBe(13);
  });

  it("lit le paramètre ?table= de l'URL", () => {
    expect(parseTableParam("7")).toBe(7);
    expect(parseTableParam(" 12 ")).toBe(12);
    expect(parseTableParam(null)).toBeNull();
    expect(parseTableParam("")).toBeNull();
    expect(parseTableParam("0")).toBeNull();
    expect(parseTableParam("-3")).toBeNull();
    expect(parseTableParam("4abc")).toBeNull();
    expect(parseTableParam("1000")).toBeNull();
  });

  it("normalise l'adresse du site saisie pour les QR codes", () => {
    expect(normalizeSiteOrigin("chickenstreet.sn")).toBe("https://chickenstreet.sn");
    expect(normalizeSiteOrigin("https://www.chickenstreet.sn/menu?x=1")).toBe("https://www.chickenstreet.sn");
    expect(normalizeSiteOrigin("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(normalizeSiteOrigin("")).toBeNull();
    expect(normalizeSiteOrigin("ftp://chickenstreet.sn")).toBeNull();
    expect(normalizeSiteOrigin("pas une adresse")).toBeNull();
  });
});

describe("non-régression relecture", () => {
  it("une table offerte (0 FCFA, remise 100 %) peut être clôturée sans paiement", () => {
    const meal = order({ id: "staff", total_fcfa: 0, order_status: "completed" });
    expect(getTableStatus([meal])).toBe("billing");
    const r = settleTable([meal], [], session);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dueFcfa).toBe(0);
    expect(r.updates).toEqual([{ orderId: "staff", payments: [], payment_method: "cash" }]);
  });
});
