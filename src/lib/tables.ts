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
import { PaymentSettlement, resolvePaymentMethod, settlePayments } from "@/lib/caisse";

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
