-- ============================================================================
-- CHICKEN STREET — Migration Lot 1 : Tables & QR codes, Dashboard
-- À exécuter APRÈS schema.sql et 20261203_caisse_pos.sql. Ré-exécutable.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tables de la salle (le statut est déduit des commandes, pas stocké)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number INTEGER NOT NULL UNIQUE CHECK (table_number BETWEEN 1 AND 999),
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 40),
  zone TEXT NOT NULL CHECK (length(trim(zone)) BETWEEN 1 AND 40),
  capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity BETWEEN 1 AND 30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Plan par défaut : Salle intérieure 1–12, Terrasse Almadies 13–20
INSERT INTO public.restaurant_tables (table_number, label, zone, capacity)
SELECT n,
       'Table ' || n,
       CASE WHEN n <= 12 THEN 'Salle intérieure' ELSE 'Terrasse Almadies' END,
       CASE WHEN n <= 12 THEN 4 ELSE 2 END
FROM generate_series(1, 20) AS n
ON CONFLICT (table_number) DO NOTHING;

ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;

-- Le site client lit les tables actives (validation du ?table=X des QR codes)
DROP POLICY IF EXISTS "Public read active tables" ON public.restaurant_tables;
CREATE POLICY "Public read active tables" ON public.restaurant_tables
  FOR SELECT USING (is_active = true OR public.is_staff(ARRAY['admin', 'cuisine']));

-- Seul le gérant modifie le plan de salle
DROP POLICY IF EXISTS "Admin manage tables" ON public.restaurant_tables;
CREATE POLICY "Admin manage tables" ON public.restaurant_tables
  FOR ALL USING (public.is_staff(ARRAY['admin']))
  WITH CHECK (public.is_staff(ARRAY['admin']));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'restaurant_tables'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Horodatage des statuts (temps de préparation / livraison du dashboard)
--    Posé par le serveur : le navigateur ne peut pas falsifier ces heures.
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS ready_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.stamp_order_status_times()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.order_status = 'ready' AND NEW.ready_at IS NULL THEN
    NEW.ready_at = NOW();
  END IF;
  IF NEW.order_status = 'completed' AND NEW.completed_at IS NULL THEN
    NEW.completed_at = NOW();
  END IF;
  -- Une commande servie directement sans passer par "ready"
  IF NEW.order_status = 'completed' AND NEW.ready_at IS NULL THEN
    NEW.ready_at = NEW.completed_at;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_orders_status_times ON public.orders;
CREATE TRIGGER trg_orders_status_times
  BEFORE INSERT OR UPDATE OF order_status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_order_status_times();

CREATE INDEX IF NOT EXISTS idx_orders_table_open
  ON public.orders(table_number) WHERE service_type = 'dine_in' AND order_status <> 'cancelled';

-- ----------------------------------------------------------------------------
-- 3. Encaissement d'une addition ouverte : le staff caisse passe une commande
--    sur place de "pending" à "paid". La policy "Staff update orders" (schema.sql)
--    l'autorise déjà pour admin / cuisine / livreur ; rien à ajouter ici.
-- ----------------------------------------------------------------------------
