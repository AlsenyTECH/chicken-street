-- ============================================================================
-- STREET CHICKEN (Dakar) — Schéma Supabase Complet + Données de Démo
-- Devise : FCFA (XOF) | Multi-canal : Sur place, À emporter, Livraison
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES PRINCIPALES
-- ============================================================================

-- Catégories du menu
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Produits (buckets, tenders, ailes, burgers/wraps poulet, menus, boissons)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_fcfa INTEGER NOT NULL CHECK (price_fcfa >= 0),
  image_url TEXT NOT NULL DEFAULT '',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  prep_time_min INTEGER NOT NULL DEFAULT 12,
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Commandes clients
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  service_type TEXT NOT NULL CHECK (service_type IN ('dine_in', 'takeaway', 'delivery')),
  table_number INTEGER CHECK (table_number IS NULL OR table_number > 0),
  pickup_time TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address_text TEXT,
  delivery_landmark TEXT,
  delivery_lat DOUBLE PRECISION,
  delivery_lng DOUBLE PRECISION,
  delivery_fee_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_fcfa >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'wave', 'orange_money')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid')),
  order_status TEXT NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'preparing', 'ready', 'delivering', 'completed', 'cancelled')),
  notes TEXT,
  total_fcfa INTEGER NOT NULL CHECK (total_fcfa >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lignes de commande
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_fcfa INTEGER NOT NULL CHECK (unit_price_fcfa >= 0),
  selected_options JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Vidéos & Scènes animées de la Landing Page (Hero & Reels)
CREATE TABLE IF NOT EXISTS public.landing_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  badge TEXT,
  price_tag TEXT,
  section TEXT NOT NULL CHECK (section IN ('hero', 'reels')),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Profils staff pour RBAC Admin / Cuisine / Livreur (lié à auth.users)
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'cuisine', 'livreur')),
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEXES & TRIGGERS
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_available ON public.products(is_available);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(order_status);
CREATE INDEX IF NOT EXISTS idx_orders_service_type ON public.orders(service_type);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_landing_videos_section ON public.landing_videos(section, is_active);

-- Mise à jour automatique de updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 3. REALTIME (Suivi live client, KDS Cuisine & Vue Livreur)
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'landing_videos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.landing_videos;
  END IF;
END $$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;

-- Lecture publique du menu et des vidéos actives
CREATE POLICY "Public read categories" ON public.categories
  FOR SELECT USING (true);

CREATE POLICY "Public read products" ON public.products
  FOR SELECT USING (true);

CREATE POLICY "Public read landing_videos" ON public.landing_videos
  FOR SELECT USING (is_active = true);

-- Création de commande ouverte aux clients anonymes + suivi par orderId
CREATE POLICY "Public create orders" ON public.orders
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Public read orders by id" ON public.orders
  FOR SELECT USING (true);

CREATE POLICY "Public create order_items" ON public.order_items
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Public read order_items" ON public.order_items
  FOR SELECT USING (true);

-- Droits Staff (Admin / Cuisine / Livreur)
CREATE OR REPLACE FUNCTION public.is_staff(allowed_roles TEXT[])
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND role = ANY(allowed_roles)
  );
$$ LANGUAGE sql SECURITY DEFINER;

CREATE POLICY "Staff update orders" ON public.orders
  FOR UPDATE USING (public.is_staff(ARRAY['admin', 'cuisine', 'livreur']));

CREATE POLICY "Admin manage categories" ON public.categories
  FOR ALL USING (public.is_staff(ARRAY['admin']));

CREATE POLICY "Admin manage products" ON public.products
  FOR ALL USING (public.is_staff(ARRAY['admin']));

CREATE POLICY "Admin manage videos" ON public.landing_videos
  FOR ALL USING (public.is_staff(ARRAY['admin']));

CREATE POLICY "Staff read own profile" ON public.staff_profiles
  FOR SELECT USING (auth.uid() = id OR public.is_staff(ARRAY['admin']));

-- ============================================================================
-- 5. DONNÉES DE DÉPART
-- Le menu et les vidéos sont dans supabase/seed.sql, généré depuis
-- src/lib/demo-data.ts (node scripts/generate-seed.mjs).
-- Ordre d'installation : schema.sql, puis supabase/migrations/* dans l'ordre,
-- puis seed.sql.
-- ============================================================================
