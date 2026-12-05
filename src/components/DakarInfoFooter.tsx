"use client";

import React from "react";
import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
import { STREET_CHICKEN_COORDS, getGoogleMapsNavUrl } from "@/lib/utils";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function DakarInfoFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#141414] py-14 text-zinc-300">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-10 grid gap-6 rounded-2xl border border-white/10 bg-[#181818] p-6 sm:p-8 lg:grid-cols-3">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-[family-name:var(--font-syne)] text-base font-extrabold text-white">
                {STREET_CHICKEN_COORDS.name}
              </h3>
              <p className="mt-1 text-sm text-zinc-400">
                {STREET_CHICKEN_COORDS.address}
              </p>
              <a
                href={getGoogleMapsNavUrl(
                  STREET_CHICKEN_COORDS.lat,
                  STREET_CHICKEN_COORDS.lng
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-xs font-bold text-[#FACC15] hover:underline"
              >
                Itinéraire Google Maps →
              </a>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-[family-name:var(--font-syne)] text-base font-extrabold text-white">
                Horaires
              </h3>
              <p className="mt-1 text-sm text-zinc-400">
                {STREET_CHICKEN_COORDS.hours}
              </p>
              <p className="mt-1 text-xs text-emerald-400 font-semibold">
                ● Ouvert 7j/7 sur place, à emporter &amp; livraison
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-[family-name:var(--font-syne)] text-base font-extrabold text-white">
                Contact Dakar
              </h3>
              <p className="mt-1 text-sm text-zinc-400">
                {STREET_CHICKEN_COORDS.phone}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Naan &amp; Fried Chicken · La Street C&apos;est Chic
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-7 text-xs text-zinc-500 sm:flex-row">
          <div className="flex items-center gap-2.5 font-semibold text-zinc-300">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/chicken-street-logo.jpg"
              alt="Chicken Street"
              className="h-7 w-7 rounded-full object-cover"
            />
            <span>CHICKEN STREET DAKAR · Naan &amp; Fried Chicken</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/commander" className="hover:text-white">
              Commander
            </Link>
            {!isSupabaseConfigured() && (
              <Link href="/suivi/stc-1042" className="hover:text-white">
                Suivi
              </Link>
            )}
            <Link href="/admin" className="hover:text-white">
              Cuisine (KDS)
            </Link>
            <Link href="/admin/livraisons" className="hover:text-white">
              Livraisons
            </Link>
            <Link href="/admin/menu" className="hover:text-white">
              Gestion Menu
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
