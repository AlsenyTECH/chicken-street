"use client";

import React, { useEffect, useEffectEvent, useMemo, useState } from "react";
import { AlertTriangle, BarChart3 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { CaisseError, useStreetChickenStore } from "@/lib/store";
import { Order } from "@/types/street-chicken";
import {
  computeDashboard,
  computePeriod,
  dakarDateKey,
  formatRangeLabel,
  PeriodPreset,
} from "@/lib/analytics";
import PeriodBar from "@/components/dashboard/PeriodBar";
import KpiRow from "@/components/dashboard/KpiRow";
import BreakdownCard from "@/components/dashboard/BreakdownCard";
import HourlyChart from "@/components/dashboard/HourlyChart";
import TopProductsChart from "@/components/dashboard/TopProductsChart";
import OperationsCards from "@/components/dashboard/OperationsCards";
import { CHANNEL_COLORS, PAYMENT_COLORS, SOURCE_COLORS } from "@/components/dashboard/chartColors";

export default function DashboardPage() {
  return (
    <AdminShell>
      <DashboardGate />
    </AdminShell>
  );
}

/** Contrôle d'affichage seulement : la vraie protection des données est la RLS Supabase. */
function DashboardGate() {
  const { staffRole, isHydrated } = useStreetChickenStore();

  if (staffRole !== "admin") {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">
        Le tableau de bord est réservé à la direction (profil Gérant).
      </div>
    );
  }
  if (!isHydrated) {
    return <p className="text-sm text-zinc-500">Chargement…</p>;
  }
  return <DashboardContent />;
}

interface LoadedData {
  key: string;
  current: Order[];
  previous: Order[];
}

function DashboardContent() {
  const { fetchOrdersBetween, isDemoMode } = useStreetChickenStore();

  // « Maintenant » est figé dans l'état et ne bouge qu'avec « Actualiser » :
  // les bornes restent stables d'un rendu à l'autre.
  const [now, setNow] = useState(() => new Date());
  const [preset, setPreset] = useState<PeriodPreset>("today");
  const [customFrom, setCustomFrom] = useState(() =>
    dakarDateKey(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000))
  );
  const [customTo, setCustomTo] = useState(() => dakarDateKey(new Date()));
  const [refreshCount, setRefreshCount] = useState(0);
  const [loaded, setLoaded] = useState<LoadedData | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);

  const period = useMemo(
    () => computePeriod(preset, now, { from: customFrom, to: customTo }),
    [preset, now, customFrom, customTo]
  );

  // Clé de la requête attendue : quand elle change, on recharge.
  // Les données déjà affichées ne correspondent plus -> état « chargement ».
  const requestKey = period.ok
    ? [period.previous.fromIso, period.range.fromIso, period.range.toIso, refreshCount].join("|")
    : null;
  const loading = requestKey !== null && loaded?.key !== requestKey && failure?.key !== requestKey;
  const error = failure && failure.key === requestKey ? failure.message : null;

  // useEffectEvent lit toujours la dernière version de fetchOrdersBetween sans
  // relancer l'effet à chaque changement de la liste des commandes du store.
  const loadOrders = useEffectEvent((fromIso: string, toIso: string) =>
    fetchOrdersBetween(fromIso, toIso)
  );

  useEffect(() => {
    if (requestKey === null) return;
    // La période précédente (calculée par computePeriod) finit là où
    // commence la période choisie.
    const [previousFrom, fromIso, toIso] = requestKey.split("|");
    let active = true; // ignore une réponse arrivée après un changement de période
    Promise.all([loadOrders(fromIso, toIso), loadOrders(previousFrom, fromIso)])
      .then(([current, previous]) => {
        if (active) setLoaded({ key: requestKey, current, previous });
      })
      .catch((e: unknown) => {
        if (active) {
          setFailure({
            key: requestKey,
            message: e instanceof CaisseError ? e.message : "Chargement des commandes impossible.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [requestKey]);

  // On garde le dernier résultat affiché pendant un rechargement (atténué),
  // pour éviter que la page saute.
  const dashboard = useMemo(
    () => (loaded ? computeDashboard(loaded.current, loaded.previous) : null),
    [loaded]
  );

  const refresh = () => {
    setNow(new Date());
    setRefreshCount((c) => c + 1);
  };

  const todayKey = dakarDateKey(now);
  const rangeLabel = period.ok ? formatRangeLabel(period.range) : null;
  const previousLabel = period.ok ? formatRangeLabel(period.previous) : "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
          <BarChart3 className="h-7 w-7 text-[#F59E0B]" /> Tableau de bord
        </h1>
        <p className="text-sm text-zinc-400">
          {rangeLabel ? `Période : ${rangeLabel}` : "Période à préciser"}
          {period.ok && (
            <span className="text-zinc-500"> · période précédente : {previousLabel}</span>
          )}
          {isDemoMode && <span className="text-zinc-500"> · Mode démo (données locales)</span>}
        </p>
      </div>

      <PeriodBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={customFrom}
        customTo={customTo}
        onCustomChange={(from, to) => {
          setCustomFrom(from);
          setCustomTo(to);
        }}
        maxDate={todayKey}
        loading={loading}
        onRefresh={refresh}
      />

      {!period.ok && (
        <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {period.error}
        </p>
      )}

      {error && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={refresh}
            className="rounded-lg border border-red-500/40 px-3 py-1 text-xs font-bold hover:bg-red-500/20"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Période invalide : on n'affiche pas d'anciens chiffres qui ne lui correspondent pas. */}
      {!period.ok ? null : !dashboard ? (
        loading && <p className="text-sm text-zinc-500">Chargement des commandes…</p>
      ) : (
        <div
          className={`space-y-5 transition-opacity ${loading ? "opacity-50" : ""}`}
          aria-busy={loading}
        >
          <KpiRow
            kpis={dashboard.kpis}
            revenueEvolution={dashboard.revenueEvolution}
            orderCountEvolution={dashboard.orderCountEvolution}
            averageBasketEvolution={dashboard.averageBasketEvolution}
            previousLabel="période précédente"
          />

          <div className="grid gap-3 lg:grid-cols-3">
            <BreakdownCard
              title="CA par canal"
              subtitle="Commandes non annulées"
              parts={dashboard.channels}
              colors={CHANNEL_COLORS}
            />
            <BreakdownCard
              title="CA par origine"
              subtitle="Site client ou caisse comptoir"
              parts={dashboard.sources}
              colors={SOURCE_COLORS}
            />
            <BreakdownCard
              title="Moyens de paiement"
              subtitle="Montants réellement encaissés"
              parts={dashboard.payments}
              colors={PAYMENT_COLORS}
              footnote="« Non encaissé » = chiffre d'affaires pas encore payé (addition ouverte, livraison à régler…)."
            />
          </div>

          <HourlyChart slots={dashboard.hourly} />

          <div className="grid gap-3 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <TopProductsChart
                byQuantity={dashboard.topProducts}
                byRevenue={dashboard.topProductsByRevenue}
              />
            </div>
            <OperationsCards prepTime={dashboard.prepTime} deliveryTime={dashboard.deliveryTime} />
          </div>
        </div>
      )}
    </div>
  );
}
