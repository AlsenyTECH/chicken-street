"use client";

import React, { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CashSession, Order } from "@/types/street-chicken";
import { KITCHEN_NOTE_PREFIX, PaymentSettlement, ZReport } from "@/lib/caisse";
import { summarizeTableBill } from "@/lib/tables";
import {
  formatFCFA,
  getPaymentMethodLabel,
  STREET_CHICKEN_COORDS,
} from "@/lib/utils";

const noopSubscribe = () => () => {};

/**
 * Rend son contenu directement sous <body>, dans .print-root.
 * Le CSS d'impression (globals.css) masque tout le reste de la page.
 * useSyncExternalStore renvoie false côté serveur et true dans le navigateur :
 * le portail n'est créé qu'après l'hydratation.
 * format "a4" : planche imprimée sur une page A4 (page CSS nommée, voir
 * globals.css) au lieu du rouleau 80 mm des tickets.
 */
export function PrintPortal({
  children,
  format = "ticket",
}: {
  children: React.ReactNode;
  format?: "ticket" | "a4";
}) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!isClient) return null;
  return createPortal(
    <div className={format === "a4" ? "print-root print-a4" : "print-root"}>{children}</div>,
    document.body
  );
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function serviceLabel(order: Order): string {
  if (order.service_type === "dine_in") return `SUR PLACE · TABLE ${order.table_number}`;
  if (order.service_type === "takeaway") return "À EMPORTER";
  return "LIVRAISON";
}

const Rule = () => <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />;

function Row({ left, right, bold }: { left: string; right: string; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: bold ? 700 : 400 }}>
      <span>{left}</span>
      <span style={{ whiteSpace: "nowrap" }}>{right}</span>
    </div>
  );
}

/** En-tête commun du ticket client et de l'addition de table. */
function ShopHeader() {
  return (
    <div style={{ textAlign: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/chicken-street-logo.jpg"
        alt=""
        style={{ width: 48, height: 48, borderRadius: "50%", margin: "0 auto 4px", filter: "grayscale(1)" }}
      />
      <div style={{ fontSize: 15, fontWeight: 800 }}>CHICKEN STREET®</div>
      <div>Naan &amp; Fried Chicken</div>
      <div style={{ fontSize: 10 }}>{STREET_CHICKEN_COORDS.address}</div>
      <div style={{ fontSize: 10 }}>{STREET_CHICKEN_COORDS.phone}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function ClientReceipt({
  order,
  tenderedFcfa,
  changeFcfa,
}: {
  order: Order;
  tenderedFcfa?: number;
  changeFcfa?: number;
}) {
  const subtotal = order.items.reduce((s, it) => s + it.quantity * it.unit_price_fcfa, 0);
  return (
    <div>
      <ShopHeader />
      <Rule />
      <Row left={`Commande ${order.order_number}`} right={formatDateTime(order.created_at)} bold />
      <div>{serviceLabel(order)}</div>
      {order.customer_name && <div>Client : {order.customer_name}</div>}
      <Rule />
      {order.items.map((it) => (
        <div key={it.id} style={{ marginBottom: 3 }}>
          <Row
            left={`${it.quantity} x ${it.product_name}`}
            right={formatFCFA(it.quantity * it.unit_price_fcfa)}
          />
          {it.selected_options
            .filter((o) => !o.startsWith(KITCHEN_NOTE_PREFIX))
            .map((o) => (
              <div key={o} style={{ paddingLeft: 10, fontSize: 10 }}>
                + {o}
              </div>
            ))}
        </div>
      ))}
      <Rule />
      <Row left="Sous-total" right={formatFCFA(subtotal)} />
      {(order.discount_fcfa ?? 0) > 0 && (
        <Row left={`Remise (${order.discount_reason ?? ""})`} right={`- ${formatFCFA(order.discount_fcfa ?? 0)}`} />
      )}
      {order.delivery_fee_fcfa > 0 && (
        <Row left="Livraison" right={formatFCFA(order.delivery_fee_fcfa)} />
      )}
      <div style={{ fontSize: 14, marginTop: 2 }}>
        <Row left="TOTAL TTC" right={formatFCFA(order.total_fcfa)} bold />
      </div>
      <Rule />
      {order.payments && order.payments.length > 0 ? (
        order.payments.map((p) => (
          <Row key={p.method} left={getPaymentMethodLabel(p.method)} right={formatFCFA(p.amount_fcfa)} />
        ))
      ) : (
        <Row left="Paiement" right={getPaymentMethodLabel(order.payment_method)} />
      )}
      {tenderedFcfa !== undefined && changeFcfa !== undefined && changeFcfa > 0 && (
        <>
          <Row left="Remis par le client" right={formatFCFA(tenderedFcfa)} />
          <Row left="Monnaie rendue" right={formatFCFA(changeFcfa)} bold />
        </>
      )}
      <Rule />
      <div style={{ textAlign: "center", fontWeight: 700 }}>La Street C&apos;est Chic</div>
      <div style={{ textAlign: "center", fontSize: 10 }}>Merci et à très vite !</div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function KitchenTicket({ order }: { order: Order }) {
  return (
    <div>
      <div style={{ textAlign: "center", fontSize: 12, fontWeight: 700 }}>BON CUISINE</div>
      <div style={{ textAlign: "center", fontSize: 26, fontWeight: 900 }}>{order.order_number}</div>
      <div
        style={{
          textAlign: "center",
          fontSize: 15,
          fontWeight: 800,
          border: "2px solid #000",
          padding: "2px 0",
          margin: "4px 0",
        }}
      >
        {serviceLabel(order)}
      </div>
      <div style={{ textAlign: "center" }}>
        {new Date(order.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
      </div>
      <Rule />
      {order.items.map((it) => (
        <div key={it.id} style={{ marginBottom: 6 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>
            {it.quantity} x {it.product_name}
          </div>
          {it.selected_options.map((o) =>
            o.startsWith(KITCHEN_NOTE_PREFIX) ? (
              <div key={o} style={{ fontSize: 14, fontWeight: 800, background: "#000", color: "#fff", padding: "1px 4px" }}>
                ⚠ {o.slice(KITCHEN_NOTE_PREFIX.length).toUpperCase()}
              </div>
            ) : (
              <div key={o} style={{ fontSize: 13, fontWeight: 700, paddingLeft: 8 }}>
                → {o}
              </div>
            )
          )}
        </div>
      ))}
      {order.notes && (
        <>
          <Rule />
          <div style={{ fontSize: 14, fontWeight: 800 }}>NOTE : {order.notes}</div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function ZTicket({ session, report }: { session: CashSession; report: ZReport }) {
  return (
    <div>
      <div style={{ textAlign: "center", fontSize: 15, fontWeight: 800 }}>CHICKEN STREET®</div>
      <div style={{ textAlign: "center", fontSize: 13, fontWeight: 800 }}>
        {session.status === "closed" ? "Z DE CAISSE" : "X DE CAISSE (provisoire)"}
      </div>
      <Rule />
      <Row left="Ouverture" right={formatDateTime(session.opened_at)} />
      <Row left="Par" right={session.opened_by} />
      {session.closed_at && <Row left="Clôture" right={formatDateTime(session.closed_at)} />}
      {session.closed_by && <Row left="Par" right={session.closed_by} />}
      <Rule />
      <Row left="Commandes" right={String(report.ordersCount)} />
      <Row left="Ventes brutes" right={formatFCFA(report.grossSalesFcfa)} bold />
      <Rule />
      <Row left="Espèces encaissées" right={formatFCFA(report.cashFcfa)} />
      <Row left="Wave" right={formatFCFA(report.waveFcfa)} />
      <Row left="Orange Money" right={formatFCFA(report.orangeMoneyFcfa)} />
      <Row left="Frais de livraison" right={formatFCFA(report.deliveryFeesFcfa)} />
      <Row left={`Remises (${report.discountsCount})`} right={formatFCFA(report.discountsFcfa)} />
      <Row left={`Annulations (${report.cancelledCount})`} right={formatFCFA(report.cancelledFcfa)} />
      <Row left={`Non encaissé (${report.unpaidCount})`} right={formatFCFA(report.unpaidFcfa)} />
      <Row left="dont cash livreurs" right={formatFCFA(report.driverCashPendingFcfa)} />
      <Rule />
      <Row left="Fond de caisse" right={formatFCFA(report.openingCashFcfa)} />
      <Row left="Espèces attendues" right={formatFCFA(report.expectedCashFcfa)} bold />
      {report.countedCashFcfa !== null && (
        <Row left="Espèces comptées" right={formatFCFA(report.countedCashFcfa)} bold />
      )}
      {report.varianceFcfa !== null && (
        <div style={{ fontSize: 14 }}>
          <Row
            left="ÉCART"
            right={`${report.varianceFcfa > 0 ? "+" : ""}${formatFCFA(report.varianceFcfa)}`}
            bold
          />
        </div>
      )}
      {session.notes && (
        <>
          <Rule />
          <div>Notes : {session.notes}</div>
        </>
      )}
      <Rule />
      <div style={{ marginTop: 18 }}>Signature :</div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * Addition récapitulative d'une table, imprimée après l'encaissement :
 * toutes les lignes des commandes réglées (regroupées), total et paiements.
 */
export function TableBillReceipt({
  tableNumber,
  orders,
  settlement,
}: {
  tableNumber: number;
  orders: Order[];
  settlement: PaymentSettlement;
}) {
  const bill = summarizeTableBill(orders);
  return (
    <div>
      <ShopHeader />
      <Rule />
      <div style={{ textAlign: "center", fontSize: 14, fontWeight: 800 }}>ADDITION · TABLE {tableNumber}</div>
      <div style={{ textAlign: "center" }}>{formatDateTime(new Date().toISOString())}</div>
      <div style={{ fontSize: 10 }}>Commandes : {bill.orderNumbers.join(", ")}</div>
      <Rule />
      {bill.lines.map((l) => (
        <div key={l.key} style={{ marginBottom: 3 }}>
          <Row left={`${l.quantity} x ${l.name}`} right={formatFCFA(l.totalFcfa)} />
          {l.options.map((o) => (
            <div key={o} style={{ paddingLeft: 10, fontSize: 10 }}>
              + {o}
            </div>
          ))}
        </div>
      ))}
      <Rule />
      <Row left="Sous-total" right={formatFCFA(bill.itemsSubtotalFcfa)} />
      {bill.discountFcfa > 0 && <Row left="Remises" right={`- ${formatFCFA(bill.discountFcfa)}`} />}
      <div style={{ fontSize: 14, marginTop: 2 }}>
        <Row left="TOTAL TTC" right={formatFCFA(bill.totalFcfa)} bold />
      </div>
      <Rule />
      {/* Encaissements de cette addition (espèces nettes de la monnaie rendue) */}
      {settlement.recordedPayments.map((p) => (
        <Row key={p.method} left={getPaymentMethodLabel(p.method)} right={formatFCFA(p.amount_fcfa)} />
      ))}
      {settlement.changeFcfa > 0 && (
        <>
          <Row left="Remis par le client" right={formatFCFA(settlement.tenderedFcfa)} />
          <Row left="Monnaie rendue" right={formatFCFA(settlement.changeFcfa)} bold />
        </>
      )}
      <Rule />
      <div style={{ textAlign: "center", fontWeight: 700 }}>La Street C&apos;est Chic</div>
      <div style={{ textAlign: "center", fontSize: 10 }}>Merci et à très vite !</div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export interface QrCardData {
  tableNumber: number;
  label: string;
  zone: string;
  /** Image du QR code (data URL SVG) générée avec la lib qrcode. */
  qrSrc: string;
}

/**
 * Planche A4 de cartes QR à découper (3 x 3 par page).
 * Dimensions en mm : la grille tient dans A4 moins 10 mm de marge
 * (190 x 277 mm). break-inside: avoid empêche une carte d'être coupée
 * entre deux pages.
 */
export function QrSheet({ cards }: { cards: QrCardData[] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, 60mm)",
        gridAutoRows: "88mm",
        gap: "4mm 5mm",
        justifyContent: "center",
      }}
    >
      {cards.map((c) => (
        <div
          key={c.tableNumber}
          style={{
            breakInside: "avoid",
            border: "1px dashed #999",
            borderRadius: "3mm",
            padding: "4mm",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            textAlign: "center",
            color: "#000",
            fontFamily: "var(--font-syne), system-ui, sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "2mm" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/chicken-street-logo.jpg"
              alt=""
              style={{ width: "10mm", height: "10mm", borderRadius: "50%", objectFit: "cover" }}
            />
            <span style={{ fontSize: "11pt", fontWeight: 800, letterSpacing: "0.03em" }}>CHICKEN STREET®</span>
          </div>
          <div>
            {/* nowrap + taille réduite : « Table 120 » tient sur une ligne */}
            <div style={{ fontSize: "18pt", fontWeight: 900, lineHeight: 1.1, whiteSpace: "nowrap" }}>
              Table {c.tableNumber}
            </div>
            {c.label !== `Table ${c.tableNumber}` && (
              <div
                style={{
                  fontSize: "10pt",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {c.label}
              </div>
            )}
            <div style={{ fontSize: "8pt", color: "#444" }}>{c.zone}</div>
          </div>
          {/* Carte de hauteur fixe : le QR rétrécit quand une ligne de nom s'ajoute */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={c.qrSrc}
            alt={`QR code table ${c.tableNumber}`}
            style={
              c.label !== `Table ${c.tableNumber}`
                ? { width: "35mm", height: "35mm" }
                : { width: "40mm", height: "40mm" }
            }
          />
          <div style={{ fontSize: "10pt", fontWeight: 700 }}>Scannez pour commander</div>
        </div>
      ))}
    </div>
  );
}
