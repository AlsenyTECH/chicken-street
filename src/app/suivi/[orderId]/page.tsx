import React, { Suspense } from "react";
import Navbar from "@/components/Navbar";
import CartDrawer from "@/components/CartDrawer";
import DakarInfoFooter from "@/components/DakarInfoFooter";
import OrderTrackingClient from "@/components/OrderTrackingClient";

export default async function SuiviOrderPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0C]">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <Suspense
          fallback={
            <div className="rounded-3xl border border-white/10 bg-[#141416] p-10 text-center text-sm text-zinc-400">
              Chargement du suivi...
            </div>
          }
        >
          <OrderTrackingClient orderId={orderId} />
        </Suspense>
      </main>
      <DakarInfoFooter />
      <CartDrawer />
    </div>
  );
}
