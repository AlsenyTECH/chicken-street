"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CashSession, Order } from "@/types/street-chicken";
import { ZReport } from "@/lib/caisse";
import { ClientReceipt, KitchenTicket, PrintPortal, ZTicket } from "./PrintTickets";

export type PrintJob =
  | {
      kind: "client" | "kitchen" | "both";
      order: Order;
      tenderedFcfa?: number;
      changeFcfa?: number;
    }
  | { kind: "z"; session: CashSession; report: ZReport };

/**
 * Impression en deux temps :
 *  1. print(job) place le ticket dans le portail d'impression (state) ;
 *  2. l'effet appelle window.print() à l'image suivante, une fois le ticket
 *     réellement affiché dans le DOM.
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
    const id = requestAnimationFrame(() => window.print());
    return () => cancelAnimationFrame(id);
  }, [nonce]);

  const printArea = job ? (
    <PrintPortal>
      {job.kind === "z" ? (
        <ZTicket session={job.session} report={job.report} />
      ) : (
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
          {(job.kind === "kitchen" || job.kind === "both") && (
            <KitchenTicket order={job.order} />
          )}
        </>
      )}
    </PrintPortal>
  ) : null;

  return { print, printArea };
}
