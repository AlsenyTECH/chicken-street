/**
 * Couleurs des graphiques du tableau de bord (thème sombre, cartes #141416).
 * Chaque groupe a été vérifié avec le validateur de palette (daltonisme,
 * contraste ≥ 3:1 sur la carte) DANS L'ORDRE ci-dessous : l'ordre compte, car
 * ce sont les couleurs voisines dans une barre qui doivent se distinguer.
 * La couleur suit l'entité (Wave est toujours bleu), jamais son rang.
 */
import { OrderSource, ServiceType } from "@/types/street-chicken";
import { PaymentBreakdownKey } from "@/lib/analytics";

export const CHANNEL_COLORS: Record<ServiceType, string> = {
  dine_in: "#00a888", // vert d'eau
  takeaway: "#9887ef", // violet
  delivery: "#d28e05", // jaune
};

export const SOURCE_COLORS: Record<OrderSource, string> = {
  online: "#e24d8b", // magenta
  pos: "#9887ef", // violet
};

export const PAYMENT_COLORS: Record<PaymentBreakdownKey, string> = {
  cash: "#0aac23", // vert
  wave: "#338ced", // bleu (proche de la marque Wave)
  orange_money: "#e76624", // orange (proche de la marque Orange Money)
  unpaid: "#71717a", // gris neutre : un reste, pas une catégorie
};

/** Mise en avant (heures de pointe, barres du top 10) et contexte grisé. */
export const ACCENT = "#F59E0B";
export const MUTED = "#71717a";

/** Encre et repères (texte jamais coloré comme une série). */
export const GRID = "#26262a";
export const BASELINE = "#3f3f46";
export const DELTA_UP = "#53c556";
export const DELTA_DOWN = "#eb6263";
