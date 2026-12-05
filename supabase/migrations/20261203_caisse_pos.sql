-- ============================================================================
-- CHICKEN STREET — Migration Lot 1 : Caisse POS & Z de caisse
-- À exécuter APRÈS supabase/schema.sql (SQL Editor Supabase).
-- Ré-exécutable sans erreur.
-- ============================================================================

-- is_staff : on fixe le search_path (bonne pratique pour une fonction SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.is_staff(allowed_roles TEXT[])
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND role = ANY(allowed_roles)
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 1. Sessions de caisse (ouverture / Z de caisse)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opened_by TEXT NOT NULL,
  closed_by TEXT,
  opened_by_user UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  opening_cash_fcfa INTEGER NOT NULL CHECK (opening_cash_fcfa >= 0),
  expected_cash_fcfa INTEGER,
  counted_cash_fcfa INTEGER CHECK (counted_cash_fcfa IS NULL OR counted_cash_fcfa >= 0),
  total_cash_fcfa INTEGER,
  total_wave_fcfa INTEGER,
  total_om_fcfa INTEGER,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  CHECK (status = 'open' OR (closed_at IS NOT NULL AND counted_cash_fcfa IS NOT NULL))
);

-- Une seule caisse ouverte à la fois
CREATE UNIQUE INDEX IF NOT EXISTS uniq_cash_sessions_one_open
  ON public.cash_sessions ((true)) WHERE status = 'open';

-- ----------------------------------------------------------------------------
-- 2. Colonnes caisse sur orders
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'online',
  ADD COLUMN IF NOT EXISTS discount_fcfa INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_reason TEXT,
  ADD COLUMN IF NOT EXISTS cash_session_id UUID REFERENCES public.cash_sessions(id);

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_source_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_source_check CHECK (source IN ('online', 'pos'));

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('cash', 'wave', 'orange_money', 'mixed'));

-- Une remise doit toujours avoir un motif
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_discount_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_discount_check CHECK (
    discount_fcfa >= 0
    AND (discount_fcfa = 0 OR length(trim(coalesce(discount_reason, ''))) >= 3)
  );

CREATE INDEX IF NOT EXISTS idx_orders_cash_session ON public.orders(cash_session_id);

-- ----------------------------------------------------------------------------
-- 3. Encaissements (paiement mixte : une ligne par moyen)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash', 'wave', 'orange_money')),
  amount_fcfa INTEGER NOT NULL CHECK (amount_fcfa > 0),
  cash_session_id UUID REFERENCES public.cash_sessions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_payments_order ON public.order_payments(order_id);

-- ----------------------------------------------------------------------------
-- 4. Realtime
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'cash_sessions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cash_sessions;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. RLS : la caisse est réservée au staff (admin + cuisine/caisse)
-- ----------------------------------------------------------------------------
ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read cash_sessions" ON public.cash_sessions;
CREATE POLICY "Staff read cash_sessions" ON public.cash_sessions
  FOR SELECT USING (public.is_staff(ARRAY['admin', 'cuisine']));

DROP POLICY IF EXISTS "Staff open cash_sessions" ON public.cash_sessions;
CREATE POLICY "Staff open cash_sessions" ON public.cash_sessions
  FOR INSERT WITH CHECK (
    public.is_staff(ARRAY['admin', 'cuisine']) AND status = 'open'
  );

-- Une session clôturée ne peut plus être modifiée.
-- USING porte sur la ligne AVANT modification (seule une session ouverte peut
-- être modifiée) ; WITH CHECK porte sur la ligne APRÈS (elle peut devenir
-- « closed »). Sans WITH CHECK explicite, PostgreSQL réutilise USING pour la
-- ligne après modification, et la clôture était refusée.
DROP POLICY IF EXISTS "Staff close cash_sessions" ON public.cash_sessions;
CREATE POLICY "Staff close cash_sessions" ON public.cash_sessions
  FOR UPDATE USING (
    public.is_staff(ARRAY['admin', 'cuisine']) AND status = 'open'
  ) WITH CHECK (
    public.is_staff(ARRAY['admin', 'cuisine'])
  );

DROP POLICY IF EXISTS "Staff read order_payments" ON public.order_payments;
CREATE POLICY "Staff read order_payments" ON public.order_payments
  FOR SELECT USING (public.is_staff(ARRAY['admin', 'cuisine']));

DROP POLICY IF EXISTS "Staff create order_payments" ON public.order_payments;
CREATE POLICY "Staff create order_payments" ON public.order_payments
  FOR INSERT WITH CHECK (public.is_staff(ARRAY['admin', 'cuisine']));

-- Le site client peut toujours créer des commandes (policy "Public create orders"),
-- mais seul le staff peut créer une commande caisse, avec remise ou rattachée
-- à une session. Policy RESTRICTIVE : elle s'ajoute aux autres (ET logique).
DROP POLICY IF EXISTS "Only staff create POS orders" ON public.orders;
CREATE POLICY "Only staff create POS orders" ON public.orders
  AS RESTRICTIVE FOR INSERT WITH CHECK (
    (source = 'online' AND discount_fcfa = 0 AND cash_session_id IS NULL)
    OR public.is_staff(ARRAY['admin', 'cuisine'])
  );
