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
$$ LANGUAGE plpgsql;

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
-- 5. DONNÉES DE DÉMONSTRATION RÉALISTES — STREET CHICKEN DAKAR
-- ============================================================================

-- Catégories
INSERT INTO public.categories (id, name, slug, display_order) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Buckets & Tenders', 'buckets', 1),
  ('11111111-1111-1111-1111-111111111102', 'Ailes & Hot Wings', 'wings', 2),
  ('11111111-1111-1111-1111-111111111103', 'Burgers Poulet', 'burgers', 3),
  ('11111111-1111-1111-1111-111111111104', 'Wraps & Crispy Tacos', 'wraps', 4),
  ('11111111-1111-1111-1111-111111111105', 'Menus Combos', 'menus', 5),
  ('11111111-1111-1111-1111-111111111106', 'Sauces & Boissons', 'boissons', 6)
ON CONFLICT (slug) DO NOTHING;

-- Produits (Prix en FCFA)
INSERT INTO public.products (id, category_id, name, description, price_fcfa, image_url, is_available, is_featured, prep_time_min, options_json) VALUES
  (
    '22222222-2222-2222-2222-222222222201',
    '11111111-1111-1111-1111-111111111101',
    'Bucket Dakar Crunch (10 Pièces)',
    '10 pièces de poulet frit marinées 24h aux épices secrètes Street Chicken, panure dorée ultra-croustillante et 3 sauces maison au choix.',
    9500,
    'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=900&q=80',
    true, true, 14,
    '[
      {"id": "marinade", "label": "Intensité d''épices", "type": "single", "required": true, "choices": [{"label": "Original Croustillant", "price_delta": 0}, {"label": "Spicy Dakar (Piment doux)", "price_delta": 0}, {"label": "Kani Fire (Très relevé)", "price_delta": 300}]},
      {"id": "sauces", "label": "Sauces maison", "type": "multiple", "choices": [{"label": "Sauce Street Amber", "price_delta": 0}, {"label": "Miel Moutarde", "price_delta": 0}, {"label": "Piment Kani", "price_delta": 0}, {"label": "Ail & Fines Herbes", "price_delta": 0}]},
      {"id": "extras", "label": "Accompagnements", "type": "multiple", "choices": [{"label": "Grande Portion Frites Cajun", "price_delta": 1200}, {"label": "Coleslaw Frais", "price_delta": 800}]}
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222202',
    '11111111-1111-1111-1111-111111111101',
    'Box 6 Tenders Croustillants',
    '6 aiguillettes de filet de poulet tendres à l''intérieur, croûte dorée aux cornflakes épicés, frites maison et 2 sauces.',
    4500,
    'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=80',
    true, true, 10,
    '[
      {"id": "size", "label": "Formule", "type": "single", "required": true, "choices": [{"label": "Box Tenders + Frites", "price_delta": 0}, {"label": "Menu (+ Boisson fraîche)", "price_delta": 1000}]},
      {"id": "sauces", "label": "Sauces maison", "type": "multiple", "choices": [{"label": "Sauce Street Amber", "price_delta": 0}, {"label": "Barbecue Fumé", "price_delta": 0}, {"label": "Piment Maison", "price_delta": 0}]}
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222203',
    '11111111-1111-1111-1111-111111111102',
    '8 Hot Wings Glaçage BBQ Miel',
    '8 ailes de poulet frites puis caramélisées au miel et sauce barbecue fumée, parsemées de sésame grillé.',
    4200,
    'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=900&q=80',
    true, true, 12,
    '[
      {"id": "glaze", "label": "Glaçage", "type": "single", "required": true, "choices": [{"label": "BBQ Miel", "price_delta": 0}, {"label": "Buffalo Dakar Spicy", "price_delta": 0}, {"label": "Ail Parmesan", "price_delta": 400}]}
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222204',
    '11111111-1111-1111-1111-111111111103',
    'Le Street Crispy Burger',
    'Filet de poulet pané minute ultra-croquant, cheddar fondant, pickles, laitue iceberg et sauce Street Amber dans un pain brioché toasté.',
    3800,
    'https://images.unsplash.com/photo-1615557960916-5f4791effe9d?auto=format&fit=crop&w=900&q=80',
    true, true, 11,
    '[
      {"id": "size", "label": "Formule", "type": "single", "required": true, "choices": [{"label": "Burger seul", "price_delta": 0}, {"label": "Menu (+ Frites & Boisson)", "price_delta": 1400}]},
      {"id": "extras", "label": "Suppléments", "type": "multiple", "choices": [{"label": "Double Filet Crispy", "price_delta": 1200}, {"label": "Extra Cheddar", "price_delta": 500}]}
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222205',
    '11111111-1111-1111-1111-111111111104',
    'Wrap Crispy Poulet & Sauce Fromagère',
    'Tortilla grillée garnie de tenders croustillants, frites dorées, sauce fromagère maison, oignons rouges et sauce algérienne.',
    4000,
    'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=80',
    true, true, 12,
    '[
      {"id": "size", "label": "Taille", "type": "single", "required": true, "choices": [{"label": "Wrap Classique", "price_delta": 0}, {"label": "Tacos Crispy XL (Gratiné)", "price_delta": 1200}]}
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222206',
    '11111111-1111-1111-1111-111111111105',
    'Menu Teranga Street Bucket (4 Pers.)',
    '16 pièces poulet & tenders + 10 Hot Wings + 4 Frites Cajun + 4 Sauces maison + 1 Bouteille 1.5L.',
    18500,
    'https://images.unsplash.com/photo-1513639776629-7b61b0ac49cb?auto=format&fit=crop&w=900&q=80',
    true, true, 20,
    '[
      {"id": "drink", "label": "Boisson 1.5L incluse", "type": "single", "required": true, "choices": [{"label": "Coca-Cola 1.5L", "price_delta": 0}, {"label": "Sprite 1.5L", "price_delta": 0}, {"label": "Bissap Maison 1L", "price_delta": 0}]}
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222207',
    '11111111-1111-1111-1111-111111111106',
    'Jus de Bissap Menthe Glacé (50cl)',
    'Infusion artisanale de fleurs d''hibiscus, menthe fraîche et pointe de vanille.',
    1200,
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80',
    true, false, 2,
    '[]'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

-- Scènes & Vidéos Landing Page (video_url optionnel : l'animation StreetChickenMotionStage prend le relais si vide)
INSERT INTO public.landing_videos (id, title, subtitle, video_url, thumbnail_url, badge, price_tag, section, display_order, is_active) VALUES
  (
    '33333333-3333-3333-3333-333333333301',
    'Le Poulet Croustillant qui fait vibrer Dakar',
    'Mariné 24h aux épices maison, pané à la minute & servi brûlant aux Almadies',
    '',
    'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=1400&q=80',
    'FRIT MINUTE',
    'Dès 3 500 FCFA',
    'hero', 1, true
  ),
  (
    '33333333-3333-3333-3333-333333333302',
    'Bucket Dakar Crunch 10 Pièces',
    'Panure dorée, croustillant extrême et trio de sauces maison',
    '',
    'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80',
    'BEST-SELLER',
    '9 500 FCFA',
    'reels', 1, true
  ),
  (
    '33333333-3333-3333-3333-333333333303',
    'Hot Wings BBQ Miel & Kani',
    'Caramélisées à la flamme, graines de sésame & piment doux',
    '',
    'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80',
    'SPICY DAKAR',
    '4 200 FCFA',
    'reels', 2, true
  ),
  (
    '33333333-3333-3333-3333-333333333304',
    'Tenders Dorés & Sauce Amber',
    'Aiguillettes de filet 100% tendres + frites cajun maison',
    '',
    'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80',
    'CRUNCH BOX',
    '4 500 FCFA',
    'reels', 3, true
  )
ON CONFLICT (id) DO NOTHING;
