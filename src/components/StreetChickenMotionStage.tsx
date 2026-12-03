"use client";

import React, { useEffect, useRef, useState } from "react";

export interface StreetChickenMotionStageProps {
  variant: "hero" | "reel";
  title?: string;
  subtitle?: string;
  badge?: string;
  priceTag?: string;
  highlightTags?: string[];
  videoSrc?: string;
  posterUrl?: string;
  isMuted?: boolean;
  isPlaying?: boolean;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  onVideoReadyChange?: (ready: boolean) => void;
  accentScheme?: "amber" | "crimson" | "gold";
  className?: string;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
}

export default function StreetChickenMotionStage({
  variant,
  title,
  videoSrc,
  posterUrl,
  isMuted = true,
  isPlaying = true,
  videoRef,
  onVideoReadyChange,
  className = "",
}: StreetChickenMotionStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  const hasValidVideoSrc = Boolean(videoSrc && videoSrc.trim().length > 0);
  const showVideo = hasValidVideoSrc && videoReady && !videoFailed;

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setVideoReady(false);
      setVideoFailed(false);
      onVideoReadyChange?.(false);
    });
    return () => {
      active = false;
    };
  }, [videoSrc, onVideoReadyChange]);

  // Subtle warm fryer embers & soft heat waves over the photography/stage
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let rafId = 0;

    const particleCount = variant === "hero" ? 28 : 16;
    const particles: EmberParticle[] = [];

    const spawnParticle = (startRandomY: boolean): EmberParticle => {
      const w = width || 800;
      const h = height || 600;
      return {
        x: Math.random() * w,
        y: startRandomY ? Math.random() * h : h + Math.random() * 30,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(0.35 + Math.random() * 0.7),
        radius: 1 + Math.random() * 2.2,
        alpha: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (particles.length === 0) {
        for (let i = 0; i < particleCount; i++) {
          particles.push(spawnParticle(true));
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let tick = 0;
    const drawFrame = () => {
      if (width <= 0 || height <= 0) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      tick += 0.016;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReduced) {
          p.x += p.vx + Math.sin(tick * 1.6 + p.phase) * 0.25;
          p.y += p.vy;
          if (p.y < -15 || p.x < -15 || p.x > width + 15) {
            particles[i] = spawnParticle(false);
            continue;
          }
        }

        const heightRatio = Math.max(0, Math.min(1, p.y / height));
        const fade = p.alpha * Math.sin(heightRatio * Math.PI);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(250, 204, 21, ${fade})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      ro.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [variant]);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#111111] ${className}`}
    >
      {/* Real Photography Backdrop with smooth camera motion */}
      {posterUrl && !posterFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={posterUrl}
          alt={title || "Chicken Street Dakar"}
          onError={() => setPosterFailed(true)}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
            showVideo
              ? "opacity-0"
              : variant === "hero"
              ? "animate-ken-burns opacity-60"
              : "animate-ken-burns opacity-85"
          }`}
        />
      )}

      {/* Subtle warm golden particles canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 ${
          showVideo ? "opacity-15" : "opacity-80"
        }`}
      />

      {/* Optional MP4 Video Overlay */}
      {hasValidVideoSrc && !videoFailed && (
        <video
          ref={videoRef}
          key={videoSrc}
          autoPlay={isPlaying}
          loop
          muted={isMuted}
          playsInline
          poster={posterUrl}
          onCanPlay={() => {
            setVideoReady(true);
            onVideoReadyChange?.(true);
          }}
          onError={() => {
            setVideoFailed(true);
            setVideoReady(false);
            onVideoReadyChange?.(false);
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
            showVideo ? "opacity-90" : "opacity-0"
          }`}
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      )}
    </div>
  );
}
