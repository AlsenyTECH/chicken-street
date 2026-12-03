/**
 * Calculs de la caisse comptoir (POS) et du Z de caisse.
 *
 * Fonctions pures : pas de React, pas de stockage. Elles reçoivent des données
 * et renvoient un résultat, ce qui permet de les tester avec Vitest.
 * Tous les montants sont des entiers en FCFA.
 */
import {
  CashSession,
  Order,
  OrderPayment,
  OrderPaymentMethod,
  PaymentMethod,
} from "@/types/street-chicken";

// ---------------------------------------------------------------------------
// Ticket
// ---------------------------------------------------------------------------

export interface PosLine {
  lineId: string;
  productId: string;
  name: string;
  quantity: number;
  unitPriceFcfa: number;
  options: string[];
  /** Note pour la cuisine, ex. « sans piment ». */
  note?: string;
}

export type DiscountType = "percent" | "fixed";

export interface Discount {
  type: DiscountType;
  value: number;
  /** Motif obligatoire (geste commercial, erreur, staff…). */
  reason: string;
}

export const MIN_DISCOUNT_REASON_LENGTH = 3;

export function computeSubtotal(lines: PosLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceFcfa, 0);
}

/** Renvoie un message d'erreur, ou null si la remise est valable. */
export function validateDiscount(
  discount: Discount,
  subtotalFcfa: number
): string | null {
  const { type, value, reason } = discount;
  if (!Number.isFinite(value) || value <= 0) {
    return "La remise doit être supérieure à 0.";
  }
  if (type === "percent" && value > 100) {
    return "Une remise en % ne peut pas dépasser 100 %.";
  }
  if (type === "fixed") {
    if (!Number.isInteger(value)) {
      return "Une remise en FCFA doit être un nombre entier.";
    }
    if (value > subtotalFcfa) {
      return "La remise dépasse le montant du ticket.";
    }
  }
  if (reason.trim().length < MIN_DISCOUNT_REASON_LENGTH) {
    return "Le motif de la remise est obligatoire.";
  }
  return null;
}

/** Montant de la remise en FCFA, toujours compris entre 0 et le sous-total. */
export function computeDiscountAmount(
  subtotalFcfa: number,
  discount: Discount | null
): number {
  if (!discount || subtotalFcfa <= 0) return 0;
  const raw =
    discount.type === "percent"
      ? Math.round((subtotalFcfa * discount.value) / 100)
      : Math.round(discount.value);
  return Math.min(Math.max(raw, 0), subtotalFcfa);
}

export interface TicketTotals {
  subtotalFcfa: number;
  discountFcfa: number;
  totalFcfa: number;
}

export function computeTicketTotals(
  lines: PosLine[],
  discount: Discount | null
): TicketTotals {
  const subtotalFcfa = computeSubtotal(lines);
  const discountFcfa = computeDiscountAmount(subtotalFcfa, discount);
  return { subtotalFcfa, discountFcfa, totalFcfa: subtotalFcfa - discountFcfa };
}

// ---------------------------------------------------------------------------
// Encaissement (paiement mixte et monnaie rendue)
// ---------------------------------------------------------------------------

export interface PaymentSettlement {
  ok: boolean;
  error: string | null;
  /** Somme remise par le client, tous moyens confondus. */
  tenderedFcfa: number;
  /** Ce qu'il manque encore (0 si tout est payé). */
  remainingFcfa: number;
  /** Monnaie à rendre, uniquement en espèces. */
  changeFcfa: number;
  /** Ce qui est réellement encaissé, par moyen (espèces = remis − monnaie). */
  recordedPayments: OrderPayment[];
}

/**
 * Vérifie un encaissement, éventuellement mixte.
 * Règles :
 *  - chaque montant est un entier positif ou nul ;
 *  - Wave + Orange Money ne peuvent pas dépasser le total (on ne rend pas de
 *    monnaie sur du mobile money) ;
 *  - le total remis doit couvrir le ticket ; le surplus est rendu en espèces.
 */
export function settlePayments(
  totalFcfa: number,
  tendered: OrderPayment[]
): PaymentSettlement {
  const fail = (error: string, tenderedFcfa = 0): PaymentSettlement => ({
    ok: false,
    error,
    tenderedFcfa,
    remainingFcfa: Math.max(totalFcfa - tenderedFcfa, 0),
    changeFcfa: 0,
    recordedPayments: [],
  });

  const byMethod: Record<PaymentMethod, number> = {
    cash: 0,
    wave: 0,
    orange_money: 0,
  };
  for (const p of tendered) {
    if (!Number.isInteger(p.amount_fcfa) || p.amount_fcfa < 0) {
      return fail("Montant invalide : entier positif attendu.");
    }
    byMethod[p.method] += p.amount_fcfa;
  }

  const mobileFcfa = byMethod.wave + byMethod.orange_money;
  const tenderedFcfa = mobileFcfa + byMethod.cash;

  if (mobileFcfa > totalFcfa) {
    return fail(
      "Wave et Orange Money dépassent le total : pas de monnaie rendue sur du mobile money.",
      tenderedFcfa
    );
  }
  if (tenderedFcfa < totalFcfa) {
    return fail(`Il manque ${totalFcfa - tenderedFcfa} FCFA.`, tenderedFcfa);
  }

  const changeFcfa = tenderedFcfa - totalFcfa;
  const recorded: OrderPayment[] = (
    [
      { method: "cash", amount_fcfa: byMethod.cash - changeFcfa },
      { method: "wave", amount_fcfa: byMethod.wave },
      { method: "orange_money", amount_fcfa: byMethod.orange_money },
    ] as OrderPayment[]
  ).filter((p) => p.amount_fcfa > 0);

  return {
    ok: true,
    error: null,
    tenderedFcfa,
    remainingFcfa: 0,
    changeFcfa,
    recordedPayments: recorded,
  };
}

/** Moyen à enregistrer sur la commande d'après les encaissements. */
export function resolvePaymentMethod(
  payments: OrderPayment[]
): OrderPaymentMethod {
  if (payments.length === 0) return "cash";
  if (payments.length === 1) return payments[0].method;
  return "mixed";
}

/**
 * Montants réellement encaissés pour une commande.
 * Une commande annulée ou non payée n'a rien encaissé.
 */
export function getOrderPayments(order: Order): OrderPayment[] {
  if (order.order_status === "cancelled") return [];
  if (order.payment_status !== "paid") return [];
  if (order.payments && order.payments.length > 0) return order.payments;
  if (order.payment_method === "mixed") return []; // détail manquant
  return [{ method: order.payment_method, amount_fcfa: order.total_fcfa }];
}

// ---------------------------------------------------------------------------
// Z de caisse
// ---------------------------------------------------------------------------

/**
 * Une commande appartient à la session si elle y est rattachée, ou, à défaut
 * (commandes du site), si elle a été créée pendant la session.
 */
export function isOrderInSession(
  order: Order,
  session: CashSession,
  now: Date = new Date()
): boolean {
  if (order.cash_session_id) return order.cash_session_id === session.id;
  const created = new Date(order.created_at).getTime();
  const start = new Date(session.opened_at).getTime();
  const end = session.closed_at
    ? new Date(session.closed_at).getTime()
    : now.getTime();
  return created >= start && created <= end;
}

export interface ZReport {
  ordersCount: number;
  /** Ventes des commandes non annulées, encaissées ou non. */
  grossSalesFcfa: number;
  cashFcfa: number;
  waveFcfa: number;
  orangeMoneyFcfa: number;
  deliveryFeesFcfa: number;
  discountsFcfa: number;
  discountsCount: number;
  cancelledCount: number;
  cancelledFcfa: number;
  /** Commandes non annulées pas encore payées. */
  unpaidCount: number;
  unpaidFcfa: number;
  /** Dont espèces de livraison pas encore reversées par les livreurs. */
  driverCashPendingFcfa: number;
  openingCashFcfa: number;
  /** Fond de caisse + espèces encaissées. */
  expectedCashFcfa: number;
  countedCashFcfa: number | null;
  /** Compté − attendu : négatif = il manque de l'argent. */
  varianceFcfa: number | null;
}

export function computeZReport(
  session: CashSession,
  allOrders: Order[],
  countedCashFcfa: number | null,
  now: Date = new Date()
): ZReport {
  const orders = allOrders.filter((o) => isOrderInSession(o, session, now));
  const r: ZReport = {
    ordersCount: 0,
    grossSalesFcfa: 0,
    cashFcfa: 0,
    waveFcfa: 0,
    orangeMoneyFcfa: 0,
    deliveryFeesFcfa: 0,
    discountsFcfa: 0,
    discountsCount: 0,
    cancelledCount: 0,
    cancelledFcfa: 0,
    unpaidCount: 0,
    unpaidFcfa: 0,
    driverCashPendingFcfa: 0,
    openingCashFcfa: session.opening_cash_fcfa,
    expectedCashFcfa: 0,
    countedCashFcfa,
    varianceFcfa: null,
  };

  for (const o of orders) {
    if (o.order_status === "cancelled") {
      r.cancelledCount += 1;
      r.cancelledFcfa += o.total_fcfa;
      continue;
    }
    r.ordersCount += 1;
    r.grossSalesFcfa += o.total_fcfa;
    r.deliveryFeesFcfa += o.delivery_fee_fcfa;
    if (o.discount_fcfa && o.discount_fcfa > 0) {
      r.discountsFcfa += o.discount_fcfa;
      r.discountsCount += 1;
    }
    if (o.payment_status !== "paid") {
      r.unpaidCount += 1;
      r.unpaidFcfa += o.total_fcfa;
      if (o.service_type === "delivery" && o.payment_method === "cash") {
        r.driverCashPendingFcfa += o.total_fcfa;
      }
    }
    for (const p of getOrderPayments(o)) {
      if (p.method === "cash") r.cashFcfa += p.amount_fcfa;
      else if (p.method === "wave") r.waveFcfa += p.amount_fcfa;
      else r.orangeMoneyFcfa += p.amount_fcfa;
    }
  }

  r.expectedCashFcfa = r.openingCashFcfa + r.cashFcfa;
  r.varianceFcfa =
    countedCashFcfa === null ? null : countedCashFcfa - r.expectedCashFcfa;
  return r;
}

/** Export CSV (séparateur « ; » pour Excel en français). */
export function zReportToCsv(report: ZReport, session: CashSession): string {
  const rows: [string, string | number][] = [
    ["Ouverture", session.opened_at],
    ["Clôture", session.closed_at ?? "en cours"],
    ["Commandes", report.ordersCount],
    ["Ventes brutes (FCFA)", report.grossSalesFcfa],
    ["Espèces encaissées (FCFA)", report.cashFcfa],
    ["Wave (FCFA)", report.waveFcfa],
    ["Orange Money (FCFA)", report.orangeMoneyFcfa],
    ["Frais de livraison (FCFA)", report.deliveryFeesFcfa],
    ["Remises (FCFA)", report.discountsFcfa],
    ["Nombre de remises", report.discountsCount],
    ["Annulations", report.cancelledCount],
    ["Montant annulé (FCFA)", report.cancelledFcfa],
    ["Non encaissé (FCFA)", report.unpaidFcfa],
    ["Dont espèces livreurs à reverser (FCFA)", report.driverCashPendingFcfa],
    ["Fond de caisse (FCFA)", report.openingCashFcfa],
    ["Espèces attendues (FCFA)", report.expectedCashFcfa],
    ["Espèces comptées (FCFA)", report.countedCashFcfa ?? ""],
    ["Écart (FCFA)", report.varianceFcfa ?? ""],
  ];
  return ["Rubrique;Valeur", ...rows.map(([k, v]) => `${k};${v}`)].join("\n");
}
