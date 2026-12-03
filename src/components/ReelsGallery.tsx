"use client";

import React, { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { LandingVideo } from "@/types/street-chicken";
import StreetChickenMotionStage from "@/components/StreetChickenMotionStage";

function ReelCard({
  video,
  index,
  total,
}: {
  video: LandingVideo;
  index: number;
  total: number;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el || !videoReady) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted((prev) => !prev);
  };

  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} sur ${total} : ${video.title}`}
      onClick={togglePlay}
      className="group relative aspect-[9/14] w-[250px] shrink-0 snap-center overflow-hidden rounded-2xl border border-white/10 bg-[#181818] sm:w-[270px]"
    >
      <StreetChickenMotionStage
        variant="reel"
        title={video.title}
        videoSrc={video.video_url}
        posterUrl={video.thumbnail_url}
        isMuted={isMuted}
        isPlaying={isPlaying}
        videoRef={videoRef}
        onVideoReadyChange={setVideoReady}
      />

      {/* Crisp Dark Bottom Scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />

      {/* Top Price / Tag */}
      <div className="absolute inset-x-3 top-3 flex items-center justify-between">
        {video.price_tag && (
          <span className="rounded-md bg-[#FACC15] px-2.5 py-1 text-[11px] font-black text-black">
            {video.price_tag}
          </span>
        )}

        {videoReady && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Activer le son" : "Couper le son"}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-[#FACC15] hover:text-black"
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              aria-label={isPlaying ? "Mettre en pause" : "Lire la vidéo"}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-[#FACC15] hover:text-black"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Title */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4">
        <h3 className="font-[family-name:var(--font-syne)] text-lg font-extrabold leading-tight text-white">
          {video.title}
        </h3>
        <p className="mt-1 text-xs text-zinc-300 line-clamp-2">
          {video.subtitle}
        </p>
        <a
          href="#menu"
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto mt-3 inline-flex items-center rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-[#FACC15] hover:text-black"
        >
          Commander
        </a>
      </div>
    </div>
  );
}

export default function ReelsGallery() {
  const { videos } = useStreetChickenStore();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const reels = videos.filter((v) => v.section === "reels" && v.is_active);

  const scrollByCard = (direction: "previous" | "next") => {
    const track = trackRef.current;
    if (!track) return;
    const step = 290;
    track.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="reels"
      aria-roledescription="carousel"
      aria-label="Spécialités Chicken Street"
      className="border-b border-white/10 bg-[#141414] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FACC15]">
              Naan &amp; Fried Chicken
            </span>
            <h2 className="mt-1.5 font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
              Nos incontournables à Dakar
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCard("previous")}
              aria-label="Précédent"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition hover:border-[#FACC15] hover:text-[#FACC15]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard("next")}
              aria-label="Suivant"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition hover:border-[#FACC15] hover:text-[#FACC15]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label="Galerie Chicken Street"
          className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2"
        >
          {reels.map((video, idx) => (
            <ReelCard
              key={video.id}
              video={video}
              index={idx}
              total={reels.length}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
