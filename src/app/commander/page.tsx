"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin } from "lucide-react";
import Navbar from "@/components/Navbar";
import CheckoutPanel from "@/components/CheckoutPanel";
import CartDrawer from "@/components/CartDrawer";
import DakarInfoFooter from "@/components/DakarInfoFooter";
import TableParamSync from "@/components/TableParamSync";

export default function CommanderPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0C]">
      <Suspense fallback={null}>
        <TableParamSync />
      </Suspense>

      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-[#F59E0B]"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour au menu
            </Link>
            <h1 className="mt-2 font-[family-name:var(--font-syne)] text-3xl font-extrabold text-white sm:text-4xl">
              Finaliser votre commande
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-400">
              <MapPin className="h-4 w-4 text-[#F59E0B]" />
              Sur place, À emporter ou Livraison géolocalisée à Dakar
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#141416] p-5 sm:p-8">
          <CheckoutPanel />
        </div>
      </main>

      <DakarInfoFooter />
      <CartDrawer />
    </div>
  );
}
