/**
 * Tableau de bord Direction : calculs purs (périodes, KPI, répartitions,
 * top des plats, affluence horaire, temps moyens). Aucun accès au store ni
 * à Supabase ici : les composants passent les commandes, on renvoie des chiffres.
 */
import {
  Order,
  OrderSource,
  PaymentMethod,
  ServiceType,
} from "@/types/street-chicken";
import { getOrderPayments } from "@/lib/caisse";

// ---------------------------------------------------------------------------
// Fuseau horaire et périodes
// ---------------------------------------------------------------------------

/**
 * Dakar vit en UTC+0 toute l'année (pas d'heure d'été). Minuit à Dakar est donc
 * minuit UTC : on construit les bornes avec Date.UTC sans décalage.
 * On passe malgré tout par Intl avec timeZone "Africa/Dakar" pour lire la date
 * et l'heure locales, afin que l'intention reste explicite dans le code.
 */
export const DAKAR_TIME_ZONE = "Africa/Dakar";
const DAKAR_UTC_OFFSET_MS = 0;
const DAY_MS = 24 * 60 * 60 * 1000;

// Formateur créé une seule fois : Intl.DateTimeFormat est coûteux à instancier.
const dakarPartsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: DAKAR_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

export interface DakarParts {
  year: number;
  month: number; // 1 à 12
  day: number;
  hour: number; // 0 à 23
}

/** Date et heure telles qu'affichées sur une horloge à Dakar. */
export function getDakarParts(date: Date): DakarParts {
  const parts = dakarPartsFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? NaN);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") };
}

/** Clé "AAAA-MM-JJ" du jour à Dakar (format des champs <input type="date">). */
export function dakarDateKey(date: Date): string {
  const { year, month, day } = getDakarParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Minuit (heure de Dakar) du jour donné, en millisecondes UTC.
 * Date.UTC accepte les jours « hors mois » (32 janvier = 1er février),
 * ce qui gère proprement les fins de mois et d'année.
 */
function dakarMidnightMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - DAKAR_UTC_OFFSET_MS;
}

function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  // Rejette les dates impossibles (31 février...) : Date.UTC les aurait décalées.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export type PeriodPreset = "today" | "last7" | "month" | "custom";

export const PERIOD_PRESET_LABELS: Record<PeriodPreset, string> = {
  today: "Aujourd'hui",
  last7: "7 derniers jours",
  month: "Ce mois",
  custom: "Plage personnalisée",
};

/** Intervalle semi-ouvert [fromIso, toIso[ : toIso est exclu. */
export interface PeriodRange {
  fromIso: string;
  toIso: string;
}

export type PeriodResult =
  | { ok: true; range: PeriodRange; previous: PeriodRange }
  | { ok: false; error: string };

/**
 * Bornes de la période choisie et de la période précédente (même durée,
 * juste avant). Les jours sont entiers, du minuit au minuit de Dakar.
 * - today : le jour courant ;
 * - last7 : les 6 jours précédents + aujourd'hui ;
 * - month : du 1er du mois à la fin d'aujourd'hui (mois en cours), pour que
 *   la comparaison porte sur une durée identique ;
 * - custom : du jour `from` au jour `to` INCLUS.
 */
export function computePeriod(
  preset: PeriodPreset,
  now: Date,
  custom?: { from: string; to: string }
): PeriodResult {
  const today = getDakarParts(now);
  const tomorrowMs = dakarMidnightMs(today.year, today.month, today.day + 1);
  let fromMs: number;
  let toMs: number;

  switch (preset) {
    case "today":
      fromMs = dakarMidnightMs(today.year, today.month, today.day);
      toMs = tomorrowMs;
      break;
    case "last7":
      fromMs = dakarMidnightMs(today.year, today.month, today.day - 6);
      toMs = tomorrowMs;
      break;
    case "month":
      fromMs = dakarMidnightMs(today.year, today.month, 1);
      toMs = tomorrowMs;
      break;
    case "custom": {
      const from = custom ? parseDateKey(custom.from) : null;
      const to = custom ? parseDateKey(custom.to) : null;
      if (!from || !to) {
        return { ok: false, error: "Choisissez une date de début et une date de fin valides." };
      }
      fromMs = dakarMidnightMs(from.year, from.month, from.day);
      // +1 jour : la date de fin est incluse en entier.
      toMs = dakarMidnightMs(to.year, to.month, to.day + 1);
      if (fromMs >= toMs) {
        return { ok: false, error: "La date de début doit précéder (ou égaler) la date de fin." };
      }
      break;
    }
  }

  const duration = toMs - fromMs;
  return {
    ok: true,
    range: { fromIso: new Date(fromMs).toISOString(), toIso: new Date(toMs).toISOString() },
    previous: {
      fromIso: new Date(fromMs - duration).toISOString(),
      toIso: new Date(fromMs).toISOString(),
    },
  };
}

/** Nombre de jours couverts par une plage (toujours entier ici). */
export function rangeDayCount(range: PeriodRange): number {
  return Math.round((Date.parse(range.toIso) - Date.parse(range.fromIso)) / DAY_MS);
}

const dakarDayFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: DAKAR_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Libellé lisible : "03/12/2026" ou "du 27/11/2026 au 03/12/2026" (fin incluse). */
export function formatRangeLabel(range: PeriodRange): string {
  const first = dakarDayFormatter.format(new Date(range.fromIso));
  // Dernier jour inclus = la veille de la borne exclue.
  const last = dakarDayFormatter.format(new Date(Date.parse(range.toIso) - 1));
  return first === last ? first : `du ${first} au ${last}`;
}

// ---------------------------------------------------------------------------
// KPI
// ---------------------------------------------------------------------------

/** Commandes qui comptent dans le chiffre d'affaires : toutes sauf les annulées. */
export function getBillableOrders(orders: Order[]): Order[] {
  return orders.filter((o) => o.order_status !== "cancelled");
}

/** Évolution en % ; null quand la période précédente vaut 0 (division impossible). */
export function computeEvolution(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export interface KpiSummary {
  revenueFcfa: number;
  orderCount: number;
  /** Arrondi au franc ; 0 quand il n'y a aucune commande. */
  averageBasketFcfa: number;
  collectedFcfa: number;
  cancelledCount: number;
  cancelledFcfa: number;
}

export function computeKpis(orders: Order[]): KpiSummary {
  const billable = getBillableOrders(orders);
  const cancelled = orders.filter((o) => o.order_status === "cancelled");
  const revenueFcfa = billable.reduce((s, o) => s + o.total_fcfa, 0);
  const collectedFcfa = orders.reduce(
    (s, o) => s + getOrderPayments(o).reduce((t, p) => t + p.amount_fcfa, 0),
    0
  );
  return {
    revenueFcfa,
    orderCount: billable.length,
    averageBasketFcfa: billable.length === 0 ? 0 : Math.round(revenueFcfa / billable.length),
    collectedFcfa,
    cancelledCount: cancelled.length,
    cancelledFcfa: cancelled.reduce((s, o) => s + o.total_fcfa, 0),
  };
}

// ---------------------------------------------------------------------------
// Répartitions
// ---------------------------------------------------------------------------

export interface BreakdownPart<K extends string> {
  key: K;
  label: string;
  amountFcfa: number;
  /** Nombre de commandes ; null quand la notion n'a pas de sens (montant non encaissé). */
  count: number | null;
  /** Part entre 0 et 1 du total de la répartition (0 si total nul). */
  share: number;
}

function withShares<K extends string>(
  parts: Omit<BreakdownPart<K>, "share">[]
): BreakdownPart<K>[] {
  const total = parts.reduce((s, p) => s + p.amountFcfa, 0);
  return parts.map((p) => ({ ...p, share: total === 0 ? 0 : p.amountFcfa / total }));
}

const CHANNELS: { key: ServiceType; label: string }[] = [
  { key: "dine_in", label: "Sur place" },
  { key: "takeaway", label: "À emporter" },
  { key: "delivery", label: "Livraison" },
];

/** CA par canal (commandes non annulées), dans un ordre fixe. */
export function computeChannelBreakdown(orders: Order[]): BreakdownPart<ServiceType>[] {
  const billable = getBillableOrders(orders);
  return withShares(
    CHANNELS.map(({ key, label }) => {
      const matching = billable.filter((o) => o.service_type === key);
      return {
        key,
        label,
        amountFcfa: matching.reduce((s, o) => s + o.total_fcfa, 0),
        count: matching.length,
      };
    })
  );
}

const SOURCES: { key: OrderSource; label: string }[] = [
  { key: "online", label: "Site client" },
  { key: "pos", label: "Caisse" },
];

/** CA par origine. `source` absent = ancienne commande du site, donc "online". */
export function computeSourceBreakdown(orders: Order[]): BreakdownPart<OrderSource>[] {
  const billable = getBillableOrders(orders);
  return withShares(
    SOURCES.map(({ key, label }) => {
      const matching = billable.filter((o) => (o.source ?? "online") === key);
      return {
        key,
        label,
        amountFcfa: matching.reduce((s, o) => s + o.total_fcfa, 0),
        count: matching.length,
      };
    })
  );
}

export type PaymentBreakdownKey = PaymentMethod | "unpaid";

/**
 * Encaissements par moyen + part non encaissée (CA − encaissé).
 * Ordre fixe Espèces, Wave, Orange Money, Non encaissé : il conditionne les
 * couleurs voisines dans la barre (vérifiées pour le daltonisme).
 * Une commande payée en « mixte » sans détail compte comme non encaissée,
 * comme dans getOrderPayments.
 */
export function computePaymentBreakdown(orders: Order[]): BreakdownPart<PaymentBreakdownKey>[] {
  const amounts: Record<PaymentMethod, number> = { cash: 0, wave: 0, orange_money: 0 };
  const counts: Record<PaymentMethod, number> = { cash: 0, wave: 0, orange_money: 0 };
  for (const order of orders) {
    const seen = new Set<PaymentMethod>();
    for (const p of getOrderPayments(order)) {
      amounts[p.method] += p.amount_fcfa;
      seen.add(p.method);
    }
    // Une commande mixte compte une fois pour chacun de ses moyens.
    for (const m of seen) counts[m] += 1;
  }
  const collected = amounts.cash + amounts.wave + amounts.orange_money;
  const revenue = getBillableOrders(orders).reduce((s, o) => s + o.total_fcfa, 0);
  return withShares<PaymentBreakdownKey>([
    { key: "cash", label: "Espèces", amountFcfa: amounts.cash, count: counts.cash },
    { key: "wave", label: "Wave", amountFcfa: amounts.wave, count: counts.wave },
    {
      key: "orange_money",
      label: "Orange Money",
      amountFcfa: amounts.orange_money,
      count: counts.orange_money,
    },
    { key: "unpaid", label: "Non encaissé", amountFcfa: Math.max(0, revenue - collected), count: null },
  ]);
}

// ---------------------------------------------------------------------------
// Top des plats
// ---------------------------------------------------------------------------

export interface TopProduct {
  name: string;
  quantity: number;
  /** CA brut des lignes : quantité × prix unitaire (avant remise, hors livraison). */
  revenueFcfa: number;
}

export type TopProductSort = "quantity" | "revenue";

/**
 * Plats les plus vendus (commandes non annulées), regroupés par nom.
 * Tri par la mesure choisie, puis par l'autre mesure, puis par nom (ordre
 * alphabétique français) : un classement stable même en cas d'égalité.
 */
export function computeTopProducts(
  orders: Order[],
  limit = 10,
  sortBy: TopProductSort = "quantity"
): TopProduct[] {
  const byName = new Map<string, TopProduct>();
  for (const order of getBillableOrders(orders)) {
    for (const item of order.items) {
      const entry = byName.get(item.product_name) ?? {
        name: item.product_name,
        quantity: 0,
        revenueFcfa: 0,
      };
      entry.quantity += item.quantity;
      entry.revenueFcfa += item.quantity * item.unit_price_fcfa;
      byName.set(item.product_name, entry);
    }
  }
  const primary: keyof TopProduct = sortBy === "quantity" ? "quantity" : "revenueFcfa";
  const secondary: keyof TopProduct = sortBy === "quantity" ? "revenueFcfa" : "quantity";
  return [...byName.values()]
    .sort(
      (a, b) =>
        (b[primary] as number) - (a[primary] as number) ||
        (b[secondary] as number) - (a[secondary] as number) ||
        a.name.localeCompare(b.name, "fr")
    )
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Affluence horaire
// ---------------------------------------------------------------------------

/**
 * Heures de pointe attendues : midi (12h-14h) et soirée (20h-01h).
 * L'heure 0 couvre 00h00-00h59, donc « jusqu'à 01h ».
 */
export const PEAK_HOURS: ReadonlySet<number> = new Set([12, 13, 20, 21, 22, 23, 0]);

/**
 * L'axe commence à 6h : le restaurant ferme à 2h, donc la soirée
 * (20h → 01h) reste d'un seul tenant au lieu d'être coupée à minuit.
 */
export const HOUR_AXIS_START = 6;

export interface HourSlot {
  hour: number;
  label: string;
  orders: number;
  revenueFcfa: number;
  isPeak: boolean;
}

/** 24 créneaux (heure de Dakar, date de création), dans l'ordre de l'axe. */
export function computeHourlyTraffic(orders: Order[]): HourSlot[] {
  const counts = new Array<number>(24).fill(0);
  const revenue = new Array<number>(24).fill(0);
  for (const order of getBillableOrders(orders)) {
    const { hour } = getDakarParts(new Date(order.created_at));
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue; // date illisible
    counts[hour] += 1;
    revenue[hour] += order.total_fcfa;
  }
  return Array.from({ length: 24 }, (_, i) => {
    const hour = (HOUR_AXIS_START + i) % 24;
    return {
      hour,
      label: `${String(hour).padStart(2, "0")}h`,
      orders: counts[hour],
      revenueFcfa: revenue[hour],
      isPeak: PEAK_HOURS.has(hour),
    };
  });
}

// ---------------------------------------------------------------------------
// Temps moyens
// ---------------------------------------------------------------------------

export interface DurationStat {
  /** Moyenne en minutes ; null sans aucun échantillon valable. */
  averageMinutes: number | null;
  samples: number;
}

function averageDuration(pairs: [string | null | undefined, string | null | undefined][]): DurationStat {
  let total = 0;
  let samples = 0;
  for (const [start, end] of pairs) {
    if (!start || !end) continue;
    const minutes = (Date.parse(end) - Date.parse(start)) / 60000;
    // NaN (date illisible) et négatif (horloges désynchronisées) sont ignorés.
    if (!Number.isFinite(minutes) || minutes < 0) continue;
    total += minutes;
    samples += 1;
  }
  return { averageMinutes: samples === 0 ? null : total / samples, samples };
}

/** Création → prête (KDS), commandes non annulées. */
export function computePrepTime(orders: Order[]): DurationStat {
  return averageDuration(getBillableOrders(orders).map((o) => [o.created_at, o.ready_at]));
}

/** Prête → livrée, commandes en livraison uniquement. */
export function computeDeliveryTime(orders: Order[]): DurationStat {
  return averageDuration(
    getBillableOrders(orders)
      .filter((o) => o.service_type === "delivery")
      .map((o) => [o.ready_at, o.completed_at])
  );
}

// ---------------------------------------------------------------------------
// Assemblage
// ---------------------------------------------------------------------------

export interface DashboardData {
  kpis: KpiSummary;
  previousKpis: KpiSummary;
  revenueEvolution: number | null;
  orderCountEvolution: number | null;
  averageBasketEvolution: number | null;
  channels: BreakdownPart<ServiceType>[];
  sources: BreakdownPart<OrderSource>[];
  payments: BreakdownPart<PaymentBreakdownKey>[];
  topProducts: TopProduct[];
  topProductsByRevenue: TopProduct[];
  hourly: HourSlot[];
  prepTime: DurationStat;
  deliveryTime: DurationStat;
}

export function computeDashboard(orders: Order[], previousOrders: Order[]): DashboardData {
  const kpis = computeKpis(orders);
  const previousKpis = computeKpis(previousOrders);
  return {
    kpis,
    previousKpis,
    revenueEvolution: computeEvolution(kpis.revenueFcfa, previousKpis.revenueFcfa),
    orderCountEvolution: computeEvolution(kpis.orderCount, previousKpis.orderCount),
    averageBasketEvolution: computeEvolution(
      kpis.averageBasketFcfa,
      previousKpis.averageBasketFcfa
    ),
    channels: computeChannelBreakdown(orders),
    sources: computeSourceBreakdown(orders),
    payments: computePaymentBreakdown(orders),
    topProducts: computeTopProducts(orders, 10, "quantity"),
    topProductsByRevenue: computeTopProducts(orders, 10, "revenue"),
    hourly: computeHourlyTraffic(orders),
    prepTime: computePrepTime(orders),
    deliveryTime: computeDeliveryTime(orders),
  };
}

// ---------------------------------------------------------------------------
// Axes des graphiques
// ---------------------------------------------------------------------------

/**
 * Haut d'axe « rond » au-dessus de la valeur max (1, 2, 2,5, 5 × 10^n),
 * pour des graduations lisibles. Jamais moins de 2, pour que la mi-hauteur
 * reste un entier sur un axe de comptage.
 */
export function niceAxisMax(value: number): number {
  if (!Number.isFinite(value) || value <= 2) return 2;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * magnitude >= value) return step * magnitude;
  }
  return 10 * magnitude;
}
