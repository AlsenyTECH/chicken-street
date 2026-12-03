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
  -- On ignore toujours les valeurs envoyées par le client : à la création,
  -- elles repartent de NULL ; à la mise à jour, des valeurs déjà en base.
  IF TG_OP = 'INSERT' THEN
    NEW.ready_at := NULL;
    NEW.completed_at := NULL;
  ELSE
    NEW.ready_at := OLD.ready_at;
    NEW.completed_at := OLD.completed_at;
  END IF;

  -- "ready" ou "delivering" : la cuisine a terminé (une livraison qui part
  -- sans être passée par "ready" était forcément prête).
  IF NEW.order_status IN ('ready', 'delivering') AND NEW.ready_at IS NULL THEN
    NEW.ready_at := NOW();
  END IF;
  IF NEW.order_status = 'completed' AND NEW.completed_at IS NULL THEN
    NEW.completed_at := NOW();
  END IF;
  -- Servie sans passer par "ready" : ready_at reste NULL et le dashboard
  -- ignore l'échantillon (pas de faux temps de 0 minute).
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Sur toutes les colonnes : un UPDATE qui ne toucherait que ready_at est aussi
-- intercepté (et neutralisé).
DROP TRIGGER IF EXISTS trg_orders_status_times ON public.orders;
CREATE TRIGGER trg_orders_status_times
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_order_status_times();

CREATE INDEX IF NOT EXISTS idx_orders_table_open
  ON public.orders(table_number) WHERE service_type = 'dine_in' AND order_status <> 'cancelled';

-- ----------------------------------------------------------------------------
-- 3. Statut de paiement : seul le staff l'établit
--    Avant les webhooks Wave / Orange Money (Lot 4), rien ne prouve qu'un
--    client a payé : une commande créée sans être staff part toujours en
--    "pending" (pas payée) et "pending" côté cuisine. Sinon, avec la seule clé
--    publique, n'importe qui pourrait créer une commande sur place « payée »
--    et sa table apparaîtrait réglée.
--    Policy RESTRICTIVE : s'ajoute (ET logique) à "Public create orders".
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Only staff create paid orders" ON public.orders;
CREATE POLICY "Only staff create paid orders" ON public.orders
  AS RESTRICTIVE FOR INSERT WITH CHECK (
    (payment_status = 'pending' AND order_status = 'pending')
    OR public.is_staff(ARRAY['admin', 'cuisine'])
  );

-- L'encaissement d'une addition ouverte (pending -> paid) passe par la policy
-- "Staff update orders" de schema.sql (admin / cuisine / livreur).
