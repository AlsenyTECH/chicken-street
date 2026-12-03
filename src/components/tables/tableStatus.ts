import { TableStatus } from "@/types/street-chicken";

/** Libellés et couleurs des statuts de table (plan, légende, compteurs). */
export const TABLE_STATUS_META: Record<
  TableStatus,
  { label: string; dot: string; card: string; text: string }
> = {
  free: {
    label: "Libre",
    dot: "bg-emerald-400",
    card: "border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-400/60",
    text: "text-emerald-300",
  },
  occupied: {
    label: "Occupée",
    dot: "bg-amber-400",
    card: "border-amber-500/40 bg-amber-500/10 hover:border-amber-400/70",
    text: "text-amber-300",
  },
  ready: {
    label: "Prête à servir",
    dot: "bg-sky-400 animate-pulse",
    card: "border-sky-400/60 bg-sky-500/15 hover:border-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.25)]",
    text: "text-sky-300",
  },
  billing: {
    label: "À encaisser",
    dot: "bg-red-500",
    card: "border-red-500/50 bg-red-500/10 hover:border-red-400/80",
    text: "text-red-300",
  },
};

/** Ordre d'affichage des compteurs et de la légende. */
export const TABLE_STATUS_ORDER: TableStatus[] = ["free", "occupied", "ready", "billing"];
