"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { AlertTriangle, Printer } from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { buildTableUrl, normalizeSiteOrigin } from "@/lib/tables";
import { PrintJob } from "@/components/caisse/usePrintJob";
import { QrCardData } from "@/components/caisse/PrintTickets";

const noopSubscribe = () => () => {};

/** QR code en SVG (net à l'impression), sous forme de data URL pour une <img>. */
async function makeQrSrc(url: string): Promise<string> {
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Planche de QR codes des tables actives, imprimable en A4. */
export default function QrCodesTab({ onPrint }: { onPrint: (job: PrintJob) => void }) {
  const { tables } = useStreetChickenStore();
  // Adresse du navigateur, lue sans effet ("" au rendu serveur)
  const browserOrigin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  // null tant que l'utilisateur n'a rien saisi : on propose l'adresse courante
  const [originInput, setOriginInput] = useState<string | null>(null);
  const rawOrigin = originInput ?? browserOrigin;
  const origin = normalizeSiteOrigin(rawOrigin);

  const activeTables = useMemo(
    () => tables.filter((t) => t.is_active).sort((a, b) => a.table_number - b.table_number),
    [tables]
  );
  // Clé stable pour l'effet : il ne relance la génération que si les numéros changent
  const numbersKey = activeTables.map((t) => t.table_number).join(",");

  const [generated, setGenerated] = useState<{ origin: string; byTable: Record<number, string> } | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (!origin || numbersKey === "") return;
    // Évite d'écrire un résultat périmé si l'adresse change pendant la génération
    let cancelled = false;
    const numbers = numbersKey.split(",").map(Number);
    Promise.all(numbers.map((n) => makeQrSrc(buildTableUrl(origin, n))))
      .then((srcs) => {
        if (cancelled) return;
        setGenerated({ origin, byTable: Object.fromEntries(numbers.map((n, i) => [n, srcs[i]])) });
        setGenError(null);
      })
      .catch(() => {
        if (!cancelled) setGenError("Génération des QR codes impossible.");
      });
    return () => {
      cancelled = true;
    };
  }, [origin, numbersKey]);

  const ready = origin !== null && generated?.origin === origin;
  const cards: QrCardData[] = ready
    ? activeTables
        .filter((t) => generated.byTable[t.table_number])
        .map((t) => ({
          tableNumber: t.table_number,
          label: t.label,
          zone: t.zone,
          qrSrc: generated.byTable[t.table_number],
        }))
    : [];

  const isLocal = origin !== null && /\/\/(localhost|127\.|192\.168\.|10\.)/.test(origin);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#141416] p-4">
        <label className="block text-xs font-semibold text-zinc-400">
          Adresse du site (encodée dans les QR codes)
          <input
            value={rawOrigin}
            onChange={(e) => setOriginInput(e.target.value)}
            placeholder="https://chickenstreet.sn"
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2.5 text-sm text-white"
          />
        </label>
        {origin === null && rawOrigin.trim() !== "" && (
          <p className="mt-2 text-xs font-semibold text-red-400">Adresse invalide (ex. https://chickenstreet.sn).</p>
        )}
        {isLocal && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Adresse locale : les téléphones des clients ne pourront pas l&apos;ouvrir. Saisissez le domaine de
            production avant d&apos;imprimer.
          </p>
        )}
        {origin && (
          <p className="mt-2 text-xs text-zinc-500">
            Exemple : la table 1 ouvre <span className="text-zinc-300">{buildTableUrl(origin, 1)}</span>
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={cards.length === 0}
            onClick={() => onPrint({ kind: "qr", cards })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-extrabold text-black disabled:opacity-40"
          >
            <Printer className="h-4 w-4" /> Imprimer la planche ({cards.length} carte{cards.length > 1 ? "s" : ""}, A4)
          </button>
          <span className="text-xs text-zinc-500">9 cartes par page A4, à découper le long des pointillés.</span>
        </div>
        {genError && <p className="mt-2 text-xs font-semibold text-red-400">{genError}</p>}
      </div>

      {activeTables.length === 0 && (
        <p className="text-center text-sm text-zinc-500">Aucune table active.</p>
      )}

      {/* Aperçu à l'écran (l'impression utilise la même carte, en mm) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {cards.map((c) => (
          <div key={c.tableNumber} className="flex flex-col items-center gap-2 rounded-2xl bg-white p-4 text-center text-black">
            <div className="flex items-center gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/chicken-street-logo.jpg" alt="" className="h-7 w-7 rounded-full object-cover" />
              <span className="font-[family-name:var(--font-syne)] text-xs font-extrabold">CHICKEN STREET®</span>
            </div>
            <p className="font-[family-name:var(--font-syne)] text-2xl font-black leading-none">Table {c.tableNumber}</p>
            <p className="text-[11px] text-zinc-600">{c.zone}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.qrSrc} alt={`QR code table ${c.tableNumber}`} className="h-32 w-32" />
            <p className="text-xs font-bold">Scannez pour commander</p>
            <button
              type="button"
              onClick={() => onPrint({ kind: "qr", cards: [c] })}
              className="mt-1 inline-flex items-center gap-1 rounded-lg bg-black/5 px-2.5 py-1 text-[11px] font-bold text-zinc-700 hover:bg-black/10"
            >
              <Printer className="h-3 w-3" /> Cette carte
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
