"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, History, Lock, Printer, RefreshCw } from "lucide-react";
import { CashSession, Order } from "@/types/street-chicken";
import { CaisseError, useStreetChickenStore } from "@/lib/store";
import { computeZReport, ZReport, zReportToCsv } from "@/lib/caisse";
import { formatFCFA } from "@/lib/utils";
import { PrintJob } from "./usePrintJob";

function parseFcfa(value: string): number {
  const v = value.replace(/\s/g, "");
  return /^\d+$/.test(v) ? Number(v) : Number.NaN;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function downloadCsv(report: ZReport, session: CashSession) {
  // BOM UTF-8 : Excel affiche correctement les accents
  const blob = new Blob(["﻿" + zReportToCsv(report, session)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `z-caisse-${session.opened_at.slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Charge les commandes d'une session (requête Supabase ou filtre local). */
function useSessionOrders(session: CashSession) {
  const { fetchSessionOrders } = useStreetChickenStore();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setOrders(await fetchSessionOrders(session));
    } catch (e) {
      setError(e instanceof CaisseError ? e.message : "Chargement impossible.");
    }
  }, [fetchSessionOrders, session]);

  useEffect(() => {
    let active = true;
    fetchSessionOrders(session)
      .then((o) => active && setOrders(o))
      .catch((e) => active && setError(e instanceof CaisseError ? e.message : "Chargement impossible."));
    return () => {
      active = false;
    };
  }, [fetchSessionOrders, session]);

  return { orders, error, refresh };
}

// ---------------------------------------------------------------------------

export function OpenSessionPanel() {
  const { openCashSession } = useStreetChickenStore();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFcfa(value);
    if (Number.isNaN(amount)) {
      setError("Saisissez le montant en FCFA (chiffres uniquement).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await openCashSession(amount);
    } catch (err) {
      setError(err instanceof CaisseError ? err.message : "Ouverture impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-md rounded-3xl border border-white/10 bg-[#141416] p-6">
      <Lock className="h-8 w-8 text-amber-400" />
      <h2 className="mt-3 text-xl font-extrabold text-white">Ouvrir la caisse</h2>
      <p className="mt-1 text-sm text-zinc-400">
        Comptez les espèces présentes dans le tiroir avant le premier client.
      </p>
      <label className="mt-5 block text-xs font-bold uppercase tracking-wide text-zinc-400">
        Fond de caisse initial (FCFA)
      </label>
      <input
        inputMode="numeric"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="ex. 25000"
        className="mt-2 w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-3 text-lg font-bold text-white"
      />
      {error && <p className="mt-2 text-sm font-semibold text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={busy || value.trim() === ""}
        className="mt-5 w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-extrabold text-black disabled:opacity-40"
      >
        {busy ? "Ouverture…" : "Ouvrir la caisse"}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------

function Line({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className={`flex justify-between gap-3 py-1 ${strong ? "font-extrabold text-white" : "text-zinc-300"} ${tone ?? ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

export function ZReportView({ report }: { report: ZReport }) {
  const v = report.varianceFcfa;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-sm">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">Ventes</p>
        <Line label="Commandes" value={String(report.ordersCount)} />
        <Line label="Ventes brutes" value={formatFCFA(report.grossSalesFcfa)} strong />
        <Line label="Espèces encaissées" value={formatFCFA(report.cashFcfa)} />
        <Line label="Wave" value={formatFCFA(report.waveFcfa)} />
        <Line label="Orange Money" value={formatFCFA(report.orangeMoneyFcfa)} />
        <Line label="Frais de livraison" value={formatFCFA(report.deliveryFeesFcfa)} />
        <Line label={`Remises (${report.discountsCount})`} value={formatFCFA(report.discountsFcfa)} />
        <Line label={`Annulations (${report.cancelledCount})`} value={formatFCFA(report.cancelledFcfa)} />
        <Line label={`Non encaissé (${report.unpaidCount})`} value={formatFCFA(report.unpaidFcfa)} />
        <Line label="dont espèces livreurs à reverser" value={formatFCFA(report.driverCashPendingFcfa)} tone="text-amber-300" />
      </div>
      <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-sm">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">Tiroir-caisse</p>
        <Line label="Fond de caisse" value={formatFCFA(report.openingCashFcfa)} />
        <Line label="+ Espèces encaissées" value={formatFCFA(report.cashFcfa)} />
        <Line label="= Espèces attendues" value={formatFCFA(report.expectedCashFcfa)} strong />
        {report.countedCashFcfa !== null && (
          <Line label="Espèces comptées" value={formatFCFA(report.countedCashFcfa)} strong />
        )}
        {v !== null && (
          <div
            className={`mt-3 rounded-xl px-3 py-2 text-base font-black ${
              v === 0 ? "bg-emerald-500/15 text-emerald-300" : v < 0 ? "bg-red-500/15 text-red-300" : "bg-amber-500/15 text-amber-300"
            }`}
          >
            <Line
              label={v === 0 ? "Caisse juste" : v < 0 ? "Manquant" : "Excédent"}
              value={`${v > 0 ? "+" : ""}${formatFCFA(v)}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function CloseSessionPanel({
  session,
  onPrint,
  onCancel,
}: {
  session: CashSession;
  onPrint: (job: PrintJob) => void;
  onCancel: () => void;
}) {
  const { closeCashSession } = useStreetChickenStore();
  const { orders, error: loadError, refresh } = useSessionOrders(session);
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState<{ session: CashSession; report: ZReport } | null>(null);

  const countedValue = counted.trim() === "" ? null : parseFcfa(counted);
  const preview = useMemo(
    () =>
      orders
        ? computeZReport(session, orders, countedValue !== null && !Number.isNaN(countedValue) ? countedValue : null)
        : null,
    [orders, session, countedValue]
  );

  if (closed) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-semibold text-emerald-200">
          Caisse clôturée le {formatDateTime(closed.session.closed_at ?? "")}. Imprimez ou exportez le Z, puis rangez le tiroir.
        </div>
        <ZReportView report={closed.report} />
        <ReportActions session={closed.session} report={closed.report} onPrint={onPrint} />
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl bg-[#F59E0B] px-5 py-3 text-sm font-extrabold text-black"
        >
          Terminer
        </button>
      </div>
    );
  }

  const submit = async () => {
    if (countedValue === null || Number.isNaN(countedValue)) {
      setError("Saisissez le montant compté dans le tiroir (chiffres uniquement).");
      return;
    }
    if (!window.confirm("Clôturer la caisse ? Le Z sera figé et ne pourra plus être modifié.")) return;
    setBusy(true);
    setError(null);
    try {
      setClosed(await closeCashSession(countedValue, notes));
    } catch (e) {
      setError(e instanceof CaisseError ? e.message : "Clôture impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Clôture de caisse (Z)</h2>
          <p className="text-sm text-zinc-400">
            Ouverte {formatDateTime(session.opened_at)} par {session.opened_by}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void refresh()} className="inline-flex items-center gap-1 rounded-xl bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300">
            <RefreshCw className="h-3.5 w-3.5" /> Actualiser
          </button>
          <button type="button" onClick={onCancel} className="rounded-xl bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300">
            Retour à la caisse
          </button>
        </div>
      </div>

      {loadError && <p className="text-sm font-semibold text-red-400">{loadError}</p>}
      {!preview ? (
        <p className="text-sm text-zinc-500">Calcul du bilan…</p>
      ) : (
        <>
          <ZReportView report={preview} />
          <div className="grid gap-3 rounded-2xl border border-white/10 bg-[#141416] p-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Espèces comptées dans le tiroir (FCFA)
              <input
                inputMode="numeric"
                value={counted}
                onChange={(e) => setCounted(e.target.value)}
                placeholder={String(preview.expectedCashFcfa)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-3 text-lg font-bold normal-case text-white"
              />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Notes (explication d&apos;un écart…)
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={200}
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3.5 py-3 text-sm normal-case text-white"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={submit}
              className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] px-5 py-3.5 text-sm font-extrabold text-white disabled:opacity-40"
            >
              {busy ? "Clôture…" : "Clôturer la caisse"}
            </button>
          </div>
          {error && <p className="text-sm font-semibold text-red-400">{error}</p>}
          <ReportActions session={session} report={preview} onPrint={onPrint} provisional />
        </>
      )}
    </div>
  );
}

function ReportActions({
  session,
  report,
  onPrint,
  provisional,
}: {
  session: CashSession;
  report: ZReport;
  onPrint: (job: PrintJob) => void;
  provisional?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onPrint({ kind: "z", session, report })}
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-zinc-200"
      >
        <Printer className="h-4 w-4" /> {provisional ? "Imprimer un X (provisoire)" : "Imprimer le Z"}
      </button>
      <button
        type="button"
        onClick={() => downloadCsv(report, session)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-zinc-200"
      >
        <Download className="h-4 w-4" /> Export CSV
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function SessionHistory({ onPrint }: { onPrint: (job: PrintJob) => void }) {
  const { cashSessions } = useStreetChickenStore();
  const closedSessions = cashSessions.filter((s) => s.status === "closed").slice(0, 10);
  const [openId, setOpenId] = useState<string | null>(null);

  if (closedSessions.length === 0) return null;
  return (
    <section className="mx-auto mt-8 max-w-3xl">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-zinc-400">
        <History className="h-4 w-4" /> Derniers Z de caisse
      </h3>
      <div className="space-y-2">
        {closedSessions.map((s) => (
          <div key={s.id} className="rounded-2xl border border-white/10 bg-[#141416] p-3">
            <button
              type="button"
              onClick={() => setOpenId(openId === s.id ? null : s.id)}
              className="flex w-full flex-wrap items-center justify-between gap-2 text-left text-sm"
            >
              <span className="font-bold text-white">
                {formatDateTime(s.opened_at)} → {s.closed_at ? formatDateTime(s.closed_at) : "?"}
              </span>
              <span className="text-zinc-400">
                Écart{" "}
                <strong
                  className={
                    (s.counted_cash_fcfa ?? 0) - (s.expected_cash_fcfa ?? 0) < 0 ? "text-red-300" : "text-emerald-300"
                  }
                >
                  {formatFCFA((s.counted_cash_fcfa ?? 0) - (s.expected_cash_fcfa ?? 0))}
                </strong>
              </span>
            </button>
            {openId === s.id && <ClosedSessionDetail session={s} onPrint={onPrint} />}
          </div>
        ))}
      </div>
    </section>
  );
}

function ClosedSessionDetail({ session, onPrint }: { session: CashSession; onPrint: (job: PrintJob) => void }) {
  const { orders, error } = useSessionOrders(session);
  if (error) return <p className="mt-3 text-sm text-red-400">{error}</p>;
  if (!orders) return <p className="mt-3 text-sm text-zinc-500">Chargement…</p>;
  // Le détail est recalculé, mais les montants du tiroir restent ceux figés à
  // la clôture (une commande soldée après coup ne doit pas changer un Z).
  const recomputed = computeZReport(session, orders, session.counted_cash_fcfa);
  const report: ZReport = {
    ...recomputed,
    cashFcfa: session.total_cash_fcfa ?? recomputed.cashFcfa,
    waveFcfa: session.total_wave_fcfa ?? recomputed.waveFcfa,
    orangeMoneyFcfa: session.total_om_fcfa ?? recomputed.orangeMoneyFcfa,
    expectedCashFcfa: session.expected_cash_fcfa ?? recomputed.expectedCashFcfa,
    varianceFcfa:
      session.counted_cash_fcfa !== null && session.expected_cash_fcfa !== null
        ? session.counted_cash_fcfa - session.expected_cash_fcfa
        : recomputed.varianceFcfa,
  };
  return (
    <div className="mt-3 space-y-3">
      <ZReportView report={report} />
      {session.notes && <p className="text-sm text-zinc-400">Notes : {session.notes}</p>}
      <ReportActions session={session} report={report} onPrint={onPrint} />
    </div>
  );
}
