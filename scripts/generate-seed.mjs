/**
 * Génère supabase/seed.sql (catégories, produits, vidéos) depuis
 * src/lib/demo-data.ts, pour que le site en ligne affiche le même menu que le
 * mode démo. À relancer après chaque modification du menu de démo :
 *
 *   node scripts/generate-seed.mjs
 *
 * Le seed est ré-exécutable (ON CONFLICT ... DO UPDATE).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = fileURLToPath(new URL("..", import.meta.url));

// demo-data.ts n'importe que des types : on le transpile en JS et on l'évalue
// sans résoudre ses imports (remplacés par un module vide).
const source = readFileSync(`${root}src/lib/demo-data.ts`, "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const mod = { exports: {} };
new Function("module", "exports", "require", outputText)(mod, mod.exports, () => ({}));
const { DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_VIDEOS } = mod.exports;

/** Littéral SQL sûr (apostrophes doublées). */
const q = (v) =>
  v === null || v === undefined ? "NULL" : typeof v === "number" || typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const jsonb = (v) => `${q(JSON.stringify(v))}::jsonb`;
const textArray = (arr) => (arr && arr.length ? `ARRAY[${arr.map(q).join(", ")}]::text[]` : "NULL");

const lines = [
  "-- ============================================================================",
  "-- CHICKEN STREET — Données de départ (menu, vidéos)",
  "-- FICHIER GÉNÉRÉ par scripts/generate-seed.mjs depuis src/lib/demo-data.ts :",
  "-- ne pas modifier à la main. Ré-exécutable.",
  "-- ============================================================================",
  "",
  "INSERT INTO public.categories (id, name, slug, display_order) VALUES",
  DEMO_CATEGORIES.map((c) => `  (${q(c.id)}, ${q(c.name)}, ${q(c.slug)}, ${c.display_order})`).join(",\n"),
  "ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, slug = EXCLUDED.slug, display_order = EXCLUDED.display_order;",
  "",
  "INSERT INTO public.products (id, category_id, name, description, price_fcfa, image_url, is_available, is_featured, prep_time_min, options_json) VALUES",
  DEMO_PRODUCTS.map(
    (p) =>
      `  (${q(p.id)}, ${q(p.category_id)}, ${q(p.name)}, ${q(p.description)}, ${p.price_fcfa}, ${q(p.image_url)}, ${p.is_available}, ${Boolean(p.is_featured)}, ${p.prep_time_min ?? 12}, ${jsonb(p.options_json)})`
  ).join(",\n"),
  "ON CONFLICT (id) DO UPDATE SET category_id = EXCLUDED.category_id, name = EXCLUDED.name, description = EXCLUDED.description,",
  "  price_fcfa = EXCLUDED.price_fcfa, image_url = EXCLUDED.image_url, is_available = EXCLUDED.is_available,",
  "  is_featured = EXCLUDED.is_featured, prep_time_min = EXCLUDED.prep_time_min, options_json = EXCLUDED.options_json;",
  "",
  "INSERT INTO public.landing_videos (id, title, subtitle, video_url, thumbnail_url, badge, price_tag, highlight_tags, accent_scheme, section, display_order, is_active) VALUES",
  DEMO_VIDEOS.map(
    (v) =>
      `  (${q(v.id)}, ${q(v.title)}, ${q(v.subtitle)}, ${q(v.video_url)}, ${q(v.thumbnail_url)}, ${q(v.badge)}, ${q(v.price_tag)}, ${textArray(v.highlight_tags)}, ${q(v.accent_scheme)}, ${q(v.section)}, ${v.display_order}, ${v.is_active})`
  ).join(",\n"),
  "ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, video_url = EXCLUDED.video_url,",
  "  thumbnail_url = EXCLUDED.thumbnail_url, badge = EXCLUDED.badge, price_tag = EXCLUDED.price_tag,",
  "  highlight_tags = EXCLUDED.highlight_tags, accent_scheme = EXCLUDED.accent_scheme, section = EXCLUDED.section,",
  "  display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;",
  "",
];

writeFileSync(`${root}supabase/seed.sql`, lines.join("\n"), "utf8");
console.log(
  `supabase/seed.sql : ${DEMO_CATEGORIES.length} catégories, ${DEMO_PRODUCTS.length} produits, ${DEMO_VIDEOS.length} vidéos`
);
