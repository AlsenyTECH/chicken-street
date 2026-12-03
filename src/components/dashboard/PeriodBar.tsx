"use client";

import React from "react";
import { Check, RefreshCw } from "lucide-react";
import { PERIOD_PRESET_LABELS, PeriodPreset } from "@/lib/analytics";

const PRESETS: PeriodPreset[] = ["today", "last7", "month", "custom"];

interface PeriodBarProps {
  preset: PeriodPreset;
  onPresetChange: (preset: PeriodPreset) => void;
  customFrom: string;
  customTo: string;
  onCustomChange: (from: string, to: string) => void;
  /** Aujourd'hui à Dakar ("AAAA-MM-JJ") : on ne choisit pas une date future. */
  maxDate: string;
  loading: boolean;
  onRefresh: () => void;
}

/** Une seule rangée de filtres, au-dessus de tout ce qu'elle filtre. */
export default function PeriodBar({
  preset,
  onPresetChange,
  customFrom,
  customTo,
  onCustomChange,
  maxDate,
  loading,
  onRefresh,
}: PeriodBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label="Période"
        className="flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-[#141416] p-1"
      >
        {PRESETS.map((p) => {
          const active = p === preset;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onPresetChange(p)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#F59E0B] text-black"
                  : "text-zinc-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              {active && <Check className="h-4 w-4" strokeWidth={3} />}
              {PERIOD_PRESET_LABELS[p]}
            </button>
          );
        })}
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          <label className="flex items-center gap-1.5">
            Du
            <input
              type="date"
              value={customFrom}
              max={maxDate}
              onChange={(e) => onCustomChange(e.target.value, customTo)}
              className="rounded-xl border border-white/10 bg-[#141416] px-3 py-2 text-sm text-white [color-scheme:dark] focus:border-[#F59E0B] focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5">
            au
            <input
              type="date"
              value={customTo}
              max={maxDate}
              onChange={(e) => onCustomChange(customFrom, e.target.value)}
              className="rounded-xl border border-white/10 bg-[#141416] px-3 py-2 text-sm text-white [color-scheme:dark] focus:border-[#F59E0B] focus:outline-none"
            />
          </label>
          <span className="text-zinc-500">(inclus)</span>
        </div>
      )}

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141416] px-4 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/5 disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        Actualiser
      </button>
    </div>
  );
}
