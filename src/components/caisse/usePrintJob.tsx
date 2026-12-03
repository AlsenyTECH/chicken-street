"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CashSession, Order } from "@/types/street-chicken";
import { PaymentSettlement, ZReport } from "@/lib/caisse";
import {
  ClientReceipt,
  KitchenTicket,
  PrintPortal,
  QrCardData,
  QrSheet,
  TableBillReceipt,
  ZTicket,
} from "./PrintTickets";

export type PrintJob =
  | {
      kind: "client" | "kitchen" | "both";
      order: Order;
      tenderedFcfa?: number;
      changeFcfa?: number;
    }
  | { kind: "z"; session: CashSession; report: ZReport }
  /** Addition récapitulative d'une table après encaissement (80 mm). */
  | { kind: "table"; tableNumber: number; orders: Order[]; settlement: PaymentSettlement }
  /** Planche de QR codes des tables (A4). */
  | { kind: "qr"; cards: QrCardData[] };

/** Attend que toutes les images du portail soient chargées (logo, QR codes). */
function waitForPrintImages(): Promise<void> {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>(".print-root img"));
  return Promise.all(
    images.map((img) =>
      img.complete
        ? null
        : new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          })
    )
  ).then(() => undefined);
}

/**
 * Impression en deux temps :
 *  1. print(job) place le ticket dans le portail d'impression (state) ;
 *  2. l'effet appelle window.print() à l'image suivante, une fois le ticket
 *     réellement affiché dans le DOM et ses images chargées (sinon le logo ou
 *     les QR codes peuvent sortir en blanc).
 * Le compteur `nonce` permet de réimprimer deux fois le même ticket.
 */
export function usePrintJob() {
  const [job, setJob] = useState<PrintJob | null>(null);
  const [nonce, setNonce] = useState(0);

  const print = useCallback((next: PrintJob) => {
    setJob(next);
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (nonce === 0) return;
    let cancelled = false;
    const id = requestAnimationFrame(() => {
      waitForPrintImages().then(() => {
        if (!cancelled) window.print();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [nonce]);

  let content: React.ReactNode = null;
  if (job) {
    switch (job.kind) {
      case "z":
        content = <ZTicket session={job.session} report={job.report} />;
        break;
      case "table":
        content = (
          <TableBillReceipt tableNumber={job.tableNumber} orders={job.orders} settlement={job.settlement} />
        );
        break;
      case "qr":
        content = <QrSheet cards={job.cards} />;
        break;
      default:
        content = (
          <>
            {(job.kind === "client" || job.kind === "both") && (
              <div className={job.kind === "both" ? "print-break" : undefined}>
                <ClientReceipt
                  order={job.order}
                  tenderedFcfa={job.tenderedFcfa}
                  changeFcfa={job.changeFcfa}
                />
              </div>
            )}
            {(job.kind === "kitchen" || job.kind === "both") && <KitchenTicket order={job.order} />}
          </>
        );
    }
  }

  const printArea = job ? (
    <PrintPortal format={job.kind === "qr" ? "a4" : "ticket"}>{content}</PrintPortal>
  ) : null;

  return { print, printArea };
}
