/**
 * Salle & tables : fonctions pures (statut, addition, répartition des paiements).
 * Le statut d'une table n'est jamais stocké : il est déduit de ses commandes,
 * ce qui évite qu'il diverge de la réalité.
 */
import {
  CashSession,
  Order,
  OrderPayment,
  PaymentMethod,
  RestaurantTable,
  TableStatus,
} from "@/types/street-chicken";
import {
  getOrderPayments,
  KITCHEN_NOTE_PREFIX,
  PaymentSettlement,
  resolvePaymentMethod,
  settlePayments,
} from "@/lib/caisse";

/**
 * Commandes « ouvertes » d'une table : sur place, non annulées, et pas encore
 * à la fois payées et servies. Triées de la plus ancienne à la plus récente.
 */
export function getTableOpenOrders(orders: Order[], tableNumber: number): Order[] {
  return orders
    .filter(
      (o) =>
        o.service_type === "dine_in" &&
        o.table_number === tableNumber &&
        o.order_status !== "cancelled" &&
        !(o.payment_status === "paid" && o.order_status === "completed")
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * Priorité : « prête à servir » (action urgente pour la salle), puis
 * « occupée » (en cuisine), puis « à encaisser » (tout est servi, reste à payer).
 */
export function getTableStatus(openOrders: Order[]): TableStatus {
  if (openOrders.length === 0) return "free";
  if (openOrders.some((o) => o.order_status === "ready")) return "ready";
  if (openOrders.some((o) => o.order_status !== "completed")) return "occupied";
  return "billing";
}

export function getUnpaidOrders(openOrders: Order[]): Order[] {
  return openOrders.filter((o) => o.payment_status !== "paid");
}

export function computeTableDue(openOrders: Order[]): number {
  return getUnpaidOrders(openOrders).reduce((s, o) => s + o.total_fcfa, 0);
}

/**
 * Répartit des encaissements (déjà nets de monnaie) sur plusieurs commandes.
 * Chaque commande reçoit exactement son total ; on puise dans l'ordre
 * espèces → Wave → Orange Money. La somme des paiements doit égaler la somme
 * des totaux, sinon on renvoie null.
 */
export function allocatePaymentsToOrders(
  orders: Pick<Order, "id" | "total_fcfa">[],
  payments: OrderPayment[]
): Record<string, OrderPayment[]> | null {
  const due = orders.reduce((s, o) => s + o.total_fcfa, 0);
  const paid = payments.reduce((s, p) => s + p.amount_fcfa, 0);
  if (due !== paid) return null;

  const order: PaymentMethod[] = ["cash", "wave", "orange_money"];
  const pool: Record<PaymentMethod, number> = { cash: 0, wave: 0, orange_money: 0 };
  for (const p of payments) pool[p.method] += p.amount_fcfa;

  const result: Record<string, OrderPayment[]> = {};
  for (const o of orders) {
    let remaining = o.total_fcfa;
    const parts: OrderPayment[] = [];
    for (const m of order) {
      if (remaining === 0) break;
      const take = Math.min(pool[m], remaining);
      if (take > 0) {
        parts.push({ method: m, amount_fcfa: take });
        pool[m] -= take;
        remaining -= take;
      }
    }
    result[o.id] = parts;
  }
  return result;
}

export interface TableOrderUpdate {
  orderId: string;
  payments: OrderPayment[];
  payment_method: Order["payment_method"];
}

export type TableSettlementResult =
  | { ok: true; updates: TableOrderUpdate[]; settlement: PaymentSettlement; dueFcfa: number }
  | { ok: false; error: string };

/** Vérifie l'encaissement d'une addition et prépare la mise à jour de chaque commande. */
export function settleTable(
  openOrders: Order[],
  tendered: OrderPayment[],
  session: CashSession | null
): TableSettlementResult {
  if (!session || session.status !== "open") {
    return { ok: false, error: "Ouvrez la caisse avant d'encaisser une table." };
  }
  const unpaid = getUnpaidOrders(openOrders);
  if (unpaid.length === 0) {
    return { ok: false, error: "Rien à encaisser sur cette table." };
  }
  const dueFcfa = unpaid.reduce((s, o) => s + o.total_fcfa, 0);
  const settlement = settlePayments(dueFcfa, tendered);
  if (!settlement.ok) return { ok: false, error: settlement.error ?? "Paiement invalide." };

  const alloc = allocatePaymentsToOrders(unpaid, settlement.recordedPayments);
  if (!alloc) return { ok: false, error: "Répartition du paiement impossible." };

  return {
    ok: true,
    dueFcfa,
    settlement,
    updates: unpaid.map((o) => ({
      orderId: o.id,
      payments: alloc[o.id],
      payment_method: resolvePaymentMethod(alloc[o.id]),
    })),
  };
}

// ---------------------------------------------------------------------------
// Configuration de la salle
// ---------------------------------------------------------------------------

/** Plan par défaut du cahier des charges : Salle 1–12, Terrasse Almadies 13–20. */
export function buildDefaultTables(): RestaurantTable[] {
  return Array.from({ length: 20 }, (_, i) => {
    const n = i + 1;
    const inside = n <= 12;
    return {
      id: `table-${n}`,
      table_number: n,
      label: `Table ${n}`,
      zone: inside ? "Salle intérieure" : "Terrasse Almadies",
      capacity: inside ? 4 : 2,
      is_active: true,
    };
  });
}

/** Renvoie un message d'erreur, ou null si la table est valable. */
export function validateTable(table: RestaurantTable, others: RestaurantTable[]): string | null {
  if (!Number.isInteger(table.table_number) || table.table_number <= 0 || table.table_number > 999) {
    return "Le numéro de table doit être un entier entre 1 et 999.";
  }
  if (others.some((t) => t.id !== table.id && t.table_number === table.table_number)) {
    return `La table ${table.table_number} existe déjà.`;
  }
  if (!Number.isInteger(table.capacity) || table.capacity < 1 || table.capacity > 30) {
    return "La capacité doit être comprise entre 1 et 30 couverts.";
  }
  if (table.label.trim().length === 0 || table.label.length > 40) {
    return "Le nom de la table est obligatoire (40 caractères max).";
  }
  if (table.zone.trim().length === 0 || table.zone.length > 40) {
    return "La zone est obligatoire (40 caractères max).";
  }
  return null;
}

/** Lien encodé dans le QR code d'une table. */
export function buildTableUrl(origin: string, tableNumber: number): string {
  return `${origin.replace(/\/+$/, "")}/?table=${tableNumber}`;
}

// ---------------------------------------------------------------------------
// Plan de salle (affichage)
// ---------------------------------------------------------------------------

/** Minutes entières écoulées depuis `fromIso` (jamais négatif, même si l'horloge diffère). */
export function getElapsedMinutes(fromIso: string, nowMs: number): number {
  const from = Date.parse(fromIso);
  if (Number.isNaN(from)) return 0;
  return Math.max(Math.floor((nowMs - from) / 60000), 0);
}

/** 0 -> "à l'instant", 12 -> "12 min", 60 -> "1 h", 65 -> "1 h 05". */
export function formatElapsed(minutes: number): string {
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function countTablesByStatus(statuses: TableStatus[]): Record<TableStatus, number> {
  const counts: Record<TableStatus, number> = { free: 0, occupied: 0, ready: 0, billing: 0 };
  for (const s of statuses) counts[s] += 1;
  return counts;
}

/** Zone des commandes sur place dont la table n'est pas (ou plus) dans le plan actif. */
export const OFF_PLAN_ZONE = "Hors plan";

export interface FloorTable {
  table: RestaurantTable;
  openOrders: Order[];
  status: TableStatus;
  dueFcfa: number;
  /** Date de la première commande ouverte (null si la table est libre). */
  firstOrderAt: string | null;
  /** Table absente du plan actif mais qui a des commandes ouvertes. */
  isOffPlan: boolean;
}

export interface FloorZone {
  zone: string;
  tables: FloorTable[];
}

export interface FloorPlan {
  zones: FloorZone[];
  counts: Record<TableStatus, number>;
}

function toFloorTable(table: RestaurantTable, orders: Order[], isOffPlan: boolean): FloorTable {
  const openOrders = getTableOpenOrders(orders, table.table_number);
  return {
    table,
    openOrders,
    status: getTableStatus(openOrders),
    dueFcfa: computeTableDue(openOrders),
    firstOrderAt: openOrders[0]?.created_at ?? null,
    isOffPlan,
  };
}

/**
 * Plan de salle : tables actives groupées par zone (zones dans l'ordre de leur
 * plus petit numéro de table), plus une zone « Hors plan » pour les commandes
 * sur place passées sur une table inconnue ou désactivée (QR d'une ancienne
 * table, numéro tapé à la main) afin qu'aucune addition ne soit oubliée.
 */
export function buildFloorPlan(tables: RestaurantTable[], orders: Order[]): FloorPlan {
  const active = tables
    .filter((t) => t.is_active)
    .sort((a, b) => a.table_number - b.table_number);
  const activeNumbers = new Set(active.map((t) => t.table_number));

  // Map conserve l'ordre d'insertion : les zones apparaissent dans l'ordre des numéros
  const byZone = new Map<string, FloorTable[]>();
  for (const t of active) {
    const list = byZone.get(t.zone) ?? [];
    list.push(toFloorTable(t, orders, false));
    byZone.set(t.zone, list);
  }

  const offPlanNumbers = new Set<number>();
  for (const o of orders) {
    if (o.service_type === "dine_in" && o.table_number !== null && !activeNumbers.has(o.table_number)) {
      offPlanNumbers.add(o.table_number);
    }
  }
  const offPlan = [...offPlanNumbers]
    .sort((a, b) => a - b)
    .map((n) => {
      const known = tables.find((t) => t.table_number === n);
      const table: RestaurantTable = known
        ? { ...known, zone: OFF_PLAN_ZONE }
        : { id: `off-plan-${n}`, table_number: n, label: `Table ${n}`, zone: OFF_PLAN_ZONE, capacity: 0, is_active: false };
      return toFloorTable(table, orders, true);
    })
    // Une table hors plan sans commande ouverte n'a rien à faire sur le plan
    .filter((ft) => ft.openOrders.length > 0);

  const zones: FloorZone[] = [...byZone.entries()].map(([zone, list]) => ({ zone, tables: list }));
  if (offPlan.length > 0) zones.push({ zone: OFF_PLAN_ZONE, tables: offPlan });

  return {
    zones,
    counts: countTablesByStatus(zones.flatMap((z) => z.tables.map((t) => t.status))),
  };
}

// ---------------------------------------------------------------------------
// Addition récapitulative (impression après encaissement d'une table)
// ---------------------------------------------------------------------------

export interface TableBillLine {
  key: string;
  name: string;
  quantity: number;
  unitPriceFcfa: number;
  totalFcfa: number;
  /** Options visibles par le client (les notes cuisine sont retirées). */
  options: string[];
}

export interface TableBillSummary {
  lines: TableBillLine[];
  orderNumbers: string[];
  /** Somme des lignes, avant remises. */
  itemsSubtotalFcfa: number;
  discountFcfa: number;
  /** Somme des totaux des commandes (ce qui a été facturé). */
  totalFcfa: number;
  /** Encaissements cumulés par moyen (espèces, Wave, Orange Money). */
  payments: OrderPayment[];
}

/**
 * Regroupe les lignes de plusieurs commandes d'une même table : deux lignes
 * identiques (même plat, même prix, mêmes options) n'en font qu'une.
 * Les notes cuisine ne figurent pas sur l'addition du client.
 */
export function summarizeTableBill(orders: Order[]): TableBillSummary {
  const lines = new Map<string, TableBillLine>();
  for (const o of orders) {
    for (const it of o.items) {
      const options = it.selected_options.filter((opt) => !opt.startsWith(KITCHEN_NOTE_PREFIX));
      const key = `${it.product_name}::${it.unit_price_fcfa}::${[...options].sort().join("|")}`;
      const line = lines.get(key);
      if (line) {
        line.quantity += it.quantity;
        line.totalFcfa += it.quantity * it.unit_price_fcfa;
      } else {
        lines.set(key, {
          key,
          name: it.product_name,
          quantity: it.quantity,
          unitPriceFcfa: it.unit_price_fcfa,
          totalFcfa: it.quantity * it.unit_price_fcfa,
          options,
        });
      }
    }
  }

  const byMethod: Record<PaymentMethod, number> = { cash: 0, wave: 0, orange_money: 0 };
  for (const o of orders) {
    for (const p of getOrderPayments(o)) byMethod[p.method] += p.amount_fcfa;
  }
  const payments = (["cash", "wave", "orange_money"] as PaymentMethod[])
    .filter((m) => byMethod[m] > 0)
    .map((m) => ({ method: m, amount_fcfa: byMethod[m] }));

  const list = [...lines.values()];
  return {
    lines: list,
    orderNumbers: orders.map((o) => o.order_number),
    itemsSubtotalFcfa: list.reduce((s, l) => s + l.totalFcfa, 0),
    discountFcfa: orders.reduce((s, o) => s + (o.discount_fcfa ?? 0), 0),
    totalFcfa: orders.reduce((s, o) => s + o.total_fcfa, 0),
    payments,
  };
}

// ---------------------------------------------------------------------------
// Petits utilitaires d'interface
// ---------------------------------------------------------------------------

/** Numéro proposé pour une nouvelle table : le plus grand + 1. */
export function nextTableNumber(tables: RestaurantTable[]): number {
  return tables.reduce((max, t) => Math.max(max, t.table_number), 0) + 1;
}

/** "?table=7" -> 7 ; absent, vide ou invalide -> null. */
export function parseTableParam(raw: string | null): number | null {
  if (raw === null || !/^\d{1,3}$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return n > 0 ? n : null;
}

/**
 * Adresse du site saisie pour les QR codes : on garde uniquement l'origine
 * (protocole + domaine + port). "chickenstreet.sn" -> "https://chickenstreet.sn".
 * Renvoie null si l'adresse n'est pas une URL http(s) valable.
 */
export function normalizeSiteOrigin(input: string): string | null {
  const raw = input.trim();
  if (raw === "") return null;
  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.origin;
  } catch {
    return null;
  }
}
