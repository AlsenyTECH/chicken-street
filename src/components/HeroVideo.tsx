"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  MapPin,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { STREET_CHICKEN_COORDS } from "@/lib/utils";
import StreetChickenMotionStage from "@/components/StreetChickenMotionStage";

export default function HeroVideo() {
  const { videos, serviceConfig } = useStreetChickenStore();
  const [isMuted, setIsMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);

  const heroVideo =
    videos.find((v) => v.section === "hero" && v.is_active) || videos[0];

  return (
    <section className="relative isolate flex min-h-[78vh] items-center overflow-hidden border-b border-white/10 bg-[#111111] py-16 sm:py-24">
      {/* Background stage (real photo + subtle motion or .mp4) */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <StreetChickenMotionStage
          variant="hero"
          title={heroVideo?.title}
          videoSrc={heroVideo?.video_url}
          posterUrl={heroVideo?.thumbnail_url}
          isMuted={isMuted}
          onVideoReadyChange={setVideoReady}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111111] via-[#111111]/85 to-[#111111]/35" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111] via-transparent to-[#111111]/40" />
      </div>

      {/* Sound toggle if video is active */}
      {videoReady && (
        <button
          type="button"
          onClick={() => setIsMuted((m) => !m)}
          aria-label={isMuted ? "Activer le son vidéo" : "Couper le son vidéo"}
          className="absolute right-5 top-6 z-20 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:border-[#FACC15]"
        >
          {isMuted ? (
            <>
              <VolumeX className="h-4 w-4 text-zinc-300" />
              <span className="hidden sm:inline">Son coupé</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4 text-[#FACC15]" />
              <span className="hidden sm:inline">Son activé</span>
            </>
          )}
        </button>
      )}

      {/* Signature 3-stripe yellow motif on the right edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-20 flex-col justify-center gap-3 opacity-90 md:flex"
      >
        <div className="h-3.5 w-full bg-[#FACC15]" />
        <div className="h-3.5 w-full bg-[#FACC15]" />
        <div className="h-3.5 w-full bg-[#FACC15]" />
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 border-l-4 border-[#FACC15] pl-3 text-xs font-extrabold uppercase tracking-[0.2em] text-[#FACC15]">
                Naan &amp; Fried Chicken · Dakar
              </span>

              {serviceConfig.serviceType === "dine_in" && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  <UtensilsCrossed className="h-3.5 w-3.5" />
                  Table {serviceConfig.tableNumber}
                </span>
              )}
            </div>

            <h1 className="font-[family-name:var(--font-syne)] text-4xl font-extrabold tracking-tight text-white sm:text-6xl leading-[1.04]">
              La Street C&apos;est{" "}
              <span className="text-[#FACC15]">Chic.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base text-zinc-300 sm:text-lg leading-relaxed">
              Cheese naans garnis, poulet frit croustillant mariné 24h, tenders
              dorés et hot wings préparés à la commande aux Almadies. Sur place,
              à emporter ou livrés chez vous à Dakar.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#menu"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#FACC15] px-7 py-4 text-base font-black text-black transition hover:bg-[#fde047] active:scale-[0.98]"
              >
                Voir la carte
                <ArrowRight className="h-5 w-5" />
              </a>

              <Link
                href="/commander"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-[#181818]/90 px-6 py-4 text-sm font-bold text-white transition hover:border-[#FACC15] hover:text-[#FACC15]"
              >
                <MapPin className="h-4 w-4 text-[#FACC15]" />
                Livraison Dakar
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-zinc-400 sm:text-sm">
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#FACC15]" />
                {STREET_CHICKEN_COORDS.hours}
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#FACC15]" />
                Route des Almadies, Dakar
              </span>
              <span className="font-semibold text-white">
                Wave · Orange Money · Espèces
              </span>
            </div>
          </div>

          {/* Authentic Chicken Street Emblem Card */}
          <div className="hidden justify-center lg:col-span-5 lg:flex">
            <div className="relative rounded-full border-2 border-[#FACC15]/40 bg-[#111111]/80 p-4 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/chicken-street-logo.jpg"
                alt="Chicken Street — Naan & Fried Chicken"
                className="h-72 w-72 rounded-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
