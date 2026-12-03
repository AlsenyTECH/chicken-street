"use client";

import React, { useState } from "react";
import {
  Check,
  Film,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { useStreetChickenStore } from "@/lib/store";
import { formatFCFA } from "@/lib/utils";
import { LandingVideo, Product } from "@/types/street-chicken";

export default function AdminMenuPage() {
  const {
    categories,
    products,
    videos,
    upsertProduct,
    deleteProduct,
    toggleProductAvailability,
    upsertVideo,
    deleteVideo,
  } = useStreetChickenStore();

  const [tab, setTab] = useState<"products" | "videos">("products");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [priceFcfa, setPriceFcfa] = useState("4500");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState(
    "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=900&q=80"
  );

  const [vidTitle, setVidTitle] = useState("");
  const [vidSubtitle, setVidSubtitle] = useState("");
  const [vidUrl, setVidUrl] = useState("");
  const [vidThumb, setVidThumb] = useState(
    "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80"
  );
  const [vidBadge, setVidBadge] = useState("STREET SPECIAL");
  const [vidPriceTag, setVidPriceTag] = useState("4 500 FCFA");
  const [vidSection, setVidSection] = useState<"hero" | "reels">("reels");

  const startEditProduct = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategoryId(p.category_id);
    setPriceFcfa(String(p.price_fcfa));
    setDescription(p.description);
    setImageUrl(p.image_url);
  };

  const resetProductForm = () => {
    setEditingId(null);
    setName("");
    setPriceFcfa("4500");
    setDescription("");
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const existing = products.find((p) => p.id === editingId);
    const payload: Product = {
      id: editingId || `prod-${Date.now()}`,
      category_id: categoryId || categories[0]?.id || "",
      name: name.trim(),
      description:
        description.trim() || "Préparé minute chez Street Chicken Dakar.",
      price_fcfa: Math.max(100, parseInt(priceFcfa, 10) || 1000),
      image_url: imageUrl.trim(),
      is_available: existing ? existing.is_available : true,
      is_featured: existing ? existing.is_featured : false,
      prep_time_min: existing?.prep_time_min || 12,
      options_json: existing?.options_json || [],
    };
    await upsertProduct(payload);
    resetProductForm();
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim()) return;
    const payload: LandingVideo = {
      id: `vid-${Date.now()}`,
      title: vidTitle.trim(),
      subtitle: vidSubtitle.trim() || "Street Chicken Dakar",
      video_url: vidUrl.trim(),
      thumbnail_url: vidThumb.trim(),
      badge: vidBadge.trim() || "STREET CHICKEN",
      price_tag: vidPriceTag.trim() || undefined,
      section: vidSection,
      display_order: videos.length + 1,
      is_active: true,
    };
    await upsertVideo(payload);
    setVidTitle("");
    setVidSubtitle("");
    setVidUrl("");
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-syne)] text-2xl font-extrabold text-white sm:text-3xl">
              Gestion du Menu &amp; Scènes Médias
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Modifiez les prix en FCFA, basculez les ruptures de stock et
              publiez des scènes animées ou fichiers .mp4 sur la Landing Page.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("products")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold ${
                tab === "products"
                  ? "bg-[#F59E0B] text-black"
                  : "border border-white/10 bg-[#141416] text-zinc-300"
              }`}
            >
              <UtensilsCrossed className="h-4 w-4" />
              Plats ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("videos")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold ${
                tab === "videos"
                  ? "bg-[#F59E0B] text-black"
                  : "border border-white/10 bg-[#141416] text-zinc-300"
              }`}
            >
              <Film className="h-4 w-4" />
              Scènes &amp; Vidéos ({videos.length})
            </button>
          </div>
        </div>

        {tab === "products" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSaveProduct}
              className="space-y-4 rounded-3xl border border-white/10 bg-[#141416] p-6 lg:col-span-4 h-fit"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
                  {editingId ? "Modifier le plat" : "Ajouter un plat"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Nom du plat *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Bucket Street Crunch"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Catégorie
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Prix (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    required
                    value={priceFcfa}
                    onChange={(e) => setPriceFcfa(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Épices, sauces maison, accompagnement..."
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  URL de l&apos;image
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3 text-sm font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                {editingId ? "Enregistrer les modifications" : "Ajouter au menu"}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-8">
              {products.map((product) => {
                const catName =
                  categories.find((c) => c.id === product.category_id)?.name ||
                  "Menu";
                return (
                  <div
                    key={product.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#141416] p-4"
                  >
                    <div className="flex items-center gap-3.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-14 w-14 rounded-xl object-cover"
                      />
                      <div>
                        <span className="text-[11px] font-bold uppercase text-zinc-500">
                          {catName}
                        </span>
                        <h3 className="text-sm font-extrabold text-white">
                          {product.name}
                        </h3>
                        <p className="text-xs font-bold text-[#F59E0B]">
                          {formatFCFA(product.price_fcfa)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void toggleProductAvailability(product.id)
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                          product.is_available
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {product.is_available ? "En stock" : "Épuisé"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditProduct(product)}
                        aria-label={`Modifier ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 hover:border-[#F59E0B]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteProduct(product.id)}
                        aria-label={`Supprimer ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAddVideo}
              className="space-y-4 rounded-3xl border border-white/10 bg-[#141416] p-6 lg:col-span-4 h-fit"
            >
              <h2 className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
                Ajouter une scène / vidéo
              </h2>
              <p className="text-xs text-zinc-400">
                Laissez le champ .mp4 vide pour utiliser l&apos;animation
                autonome StreetChickenMotionStage, ou ajoutez un fichier (ex.{" "}
                <code className="text-amber-300">
                  /videos/street-chicken/reel.mp4
                </code>
                ).
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Titre *
                </label>
                <input
                  type="text"
                  required
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  placeholder="Ex : Bucket Tenders Dakar"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Sous-titre
                </label>
                <input
                  type="text"
                  value={vidSubtitle}
                  onChange={(e) => setVidSubtitle(e.target.value)}
                  placeholder="Mariné 24h & pané minute aux Almadies"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Badge
                  </label>
                  <input
                    type="text"
                    value={vidBadge}
                    onChange={(e) => setVidBadge(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Prix affiché
                  </label>
                  <input
                    type="text"
                    value={vidPriceTag}
                    onChange={(e) => setVidPriceTag(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Section
                </label>
                <select
                  value={vidSection}
                  onChange={(e) =>
                    setVidSection(e.target.value as "hero" | "reels")
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-sm text-white"
                >
                  <option value="reels">Galerie Stories / Reels</option>
                  <option value="hero">Bannière Hero</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  URL Vidéo .mp4 (Optionnel)
                </label>
                <input
                  type="text"
                  value={vidUrl}
                  onChange={(e) => setVidUrl(e.target.value)}
                  placeholder="/videos/street-chicken/hero.mp4"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  URL Image Poster (Optionnel)
                </label>
                <input
                  type="url"
                  value={vidThumb}
                  onChange={(e) => setVidThumb(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#DC2626] py-3 text-sm font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                Publier la scène
              </button>
            </form>

            <div className="space-y-3 lg:col-span-8">
              {videos.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#141416] p-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative h-14 w-20 overflow-hidden rounded-xl border border-white/10 bg-[#0B0B0C]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={v.thumbnail_url}
                        alt={v.title}
                        className="h-full w-full object-cover opacity-80"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                          {v.section}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {v.video_url ? "MP4 configuré" : "MotionStage codé"}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-extrabold text-white">
                        {v.title}
                      </h3>
                      <p className="text-xs text-zinc-400">{v.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void upsertVideo({ ...v, is_active: !v.is_active })
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
                        v.is_active
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-zinc-700/40 text-zinc-400"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {v.is_active ? "Active" : "Masquée"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteVideo(v.id)}
                      aria-label={`Supprimer ${v.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
