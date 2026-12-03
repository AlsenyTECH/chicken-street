"use client";

import React, { useMemo, useState } from "react";
import { Clock, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useStreetChickenStore } from "@/lib/store";
import { formatFCFA } from "@/lib/utils";
import { Product } from "@/types/street-chicken";
import ProductModal from "@/components/ProductModal";

export default function MenuSection() {
  const { categories, products, addToCart, setIsCartOpen } =
    useStreetChickenStore();
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        activeCategory === "all" || p.category_id === activeCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, activeCategory, searchQuery]);

  const handleQuickOrder = (product: Product) => {
    if (!product.is_available) return;
    if (product.options_json.length > 0) {
      setSelectedProduct(product);
    } else {
      addToCart(product, 1, {});
      setIsCartOpen(true);
    }
  };

  return (
    <section id="menu" className="bg-[#111111] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FACC15]">
              La Carte · FCFA
            </span>
            <h2 className="mt-1.5 font-[family-name:var(--font-syne)] text-3xl font-extrabold text-white sm:text-4xl">
              Naans, Buckets &amp; Poulet Croustillant
            </h2>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un naan, bucket, tenders..."
              aria-label="Rechercher un plat"
              className="w-full rounded-xl border border-white/15 bg-[#181818] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
          </div>
        </div>

        {/* Catégories */}
        <div className="no-scrollbar mt-8 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeCategory === "all"
                ? "bg-[#FACC15] text-black"
                : "border border-white/10 bg-[#181818] text-zinc-300 hover:border-white/25"
            }`}
          >
            Tout ({products.length})
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition ${
                activeCategory === cat.id
                  ? "bg-[#FACC15] text-black"
                  : "border border-white/10 bg-[#181818] text-zinc-300 hover:border-white/25"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-white/10 bg-[#181818] p-10 text-center">
            <p className="text-lg font-bold text-white">
              Aucun plat trouvé pour « {searchQuery} »
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("all");
              }}
              className="mt-4 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-black text-black"
            >
              Afficher toute la carte
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border transition ${
                  product.is_available
                    ? "border-white/10 bg-[#181818] hover:border-[#FACC15]/50"
                    : "border-white/5 bg-[#141414] opacity-60"
                }`}
              >
                <div className="relative h-52 w-full overflow-hidden bg-zinc-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.image_url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-transparent to-black/15" />

                  {!product.is_available && (
                    <span className="absolute left-3 top-3 rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-extrabold uppercase text-white">
                      Épuisé
                    </span>
                  )}

                  {product.prep_time_min && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[11px] font-semibold text-zinc-200">
                      <Clock className="h-3 w-3 text-[#FACC15]" />
                      {product.prep_time_min} min
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-[family-name:var(--font-syne)] text-lg font-extrabold text-white">
                      {product.name}
                    </h3>
                    <span className="shrink-0 rounded-md bg-[#FACC15]/15 px-2.5 py-1 text-sm font-extrabold text-[#FACC15]">
                      {formatFCFA(product.price_fcfa)}
                    </span>
                  </div>

                  <p className="mt-2 flex-1 text-sm text-zinc-400 line-clamp-2">
                    {product.description}
                  </p>

                  <div className="mt-5 flex items-center justify-between gap-3">
                    {product.options_json.length > 0 ? (
                      <button
                        type="button"
                        disabled={!product.is_available}
                        onClick={() => setSelectedProduct(product)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-[#FACC15] disabled:cursor-not-allowed"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Personnaliser
                      </button>
                    ) : (
                      <span className="text-xs text-zinc-500">Recette maison</span>
                    )}

                    <button
                      type="button"
                      disabled={!product.is_available}
                      onClick={() => handleQuickOrder(product)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#FACC15] hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                      {product.is_available ? "Ajouter" : "Indisponible"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </section>
  );
}
