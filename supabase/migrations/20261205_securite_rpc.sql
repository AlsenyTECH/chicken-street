-- ============================================================================
-- CHICKEN STREET — Migration sécurité avant mise en ligne
-- À exécuter APRÈS schema.sql, 20261203_caisse_pos.sql et 20261204_tables_dashboard.sql.
-- Ré-exécutable.
--
-- Ce que change cette migration :
--  1. Les commandes ne sont plus lisibles publiquement (noms, téléphones, GPS) :
--     seul le staff les lit ; un client suit SA commande via get_order_tracking(id).
--  2. Le navigateur ne fixe plus les prix : place_online_order recalcule chaque
--     ligne depuis products (+ options) et les frais de livraison depuis le GPS.
--  3. Caisse et encaissement de table passent par des fonctions transactionnelles
--     (tout ou rien) qui vérifient le rôle staff : create_pos_order, settle_table.
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1100;

-- ----------------------------------------------------------------------------
-- Outils de calcul (mêmes règles que le front : src/lib/store.tsx, utils.ts)
-- ----------------------------------------------------------------------------

-- Prix unitaire d'une ligne : prix du produit + suppléments des options choisies,
-- jamais sous 100 FCFA. Refuse une option inconnue ou un groupe mal rempli.
CREATE OR REPLACE FUNCTION public.compute_line_unit_price(p_product public.products, p_options text[])
RETURNS integer
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_label text;
  v_group jsonb;
  v_choice jsonb;
  v_delta integer := 0;
  v_found boolean;
  v_count integer;
BEGIN
  -- 1. Chaque option choisie doit exister (première correspondance comptée)
  FOREACH v_label IN ARRAY coalesce(p_options, ARRAY[]::text[]) LOOP
    v_found := false;
    FOR v_group IN SELECT * FROM jsonb_array_elements(coalesce(p_product.options_json, '[]'::jsonb)) LOOP
      FOR v_choice IN SELECT * FROM jsonb_array_elements(coalesce(v_group->'choices', '[]'::jsonb)) LOOP
        IF NOT v_found AND v_choice->>'label' = v_label THEN
          v_found := true;
          v_delta := v_delta + coalesce((v_choice->>'price_delta')::integer, 0);
        END IF;
      END LOOP;
    END LOOP;
    IF NOT v_found THEN
      RAISE EXCEPTION 'Option inconnue pour « % » : %', p_product.name, v_label USING ERRCODE = '22023';
    END IF;
  END LOOP;

  -- 2. Groupes : « single » = un choix au plus ; « required » = au moins un
  FOR v_group IN SELECT * FROM jsonb_array_elements(coalesce(p_product.options_json, '[]'::jsonb)) LOOP
    SELECT count(*) INTO v_count
    FROM jsonb_array_elements(coalesce(v_group->'choices', '[]'::jsonb)) c
    WHERE c->>'label' = ANY (coalesce(p_options, ARRAY[]::text[]));
    IF v_group->>'type' = 'single' AND v_count > 1 THEN
      RAISE EXCEPTION 'Un seul choix possible pour « % » (%)', v_group->>'label', p_product.name USING ERRCODE = '22023';
    END IF;
    IF coalesce((v_group->>'required')::boolean, false) AND v_count = 0 THEN
      RAISE EXCEPTION 'Choix obligatoire manquant : « % » (%)', v_group->>'label', p_product.name USING ERRCODE = '22023';
    END IF;
  END LOOP;

  RETURN greatest(100, p_product.price_fcfa + v_delta);
END;
$$;

-- Frais de livraison : distance (Haversine, R = 6371 km) depuis le restaurant
-- des Almadies (14.7456, -17.5142), mêmes paliers que calculateDakarDeliveryFee.
CREATE OR REPLACE FUNCTION public.dakar_delivery_fee(p_lat double precision, p_lng double precision)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  WITH d AS (
    SELECT 2 * 6371 * asin(sqrt(
      power(sin(radians(p_lat - 14.7456) / 2), 2)
      + cos(radians(14.7456)) * cos(radians(p_lat)) * power(sin(radians(p_lng - (-17.5142)) / 2), 2)
    )) AS km
  )
  SELECT CASE WHEN km <= 2.5 THEN 500 WHEN km <= 5.5 THEN 1000 WHEN km <= 9.5 THEN 1500 ELSE 2000 END
  FROM d;
$$;

-- ----------------------------------------------------------------------------
-- 1. Commande client (site / QR code de table)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_online_order(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service text := p->>'service_type';
  v_payment text := p->>'payment_method';
  v_name text := left(trim(coalesce(p->>'customer_name', '')), 60);
  v_phone text := left(trim(coalesce(p->>'customer_phone', '')), 30);
  v_table integer;
  v_lat double precision;
  v_lng double precision;
  v_fee integer := 0;
  v_subtotal integer := 0;
  v_item jsonb;
  v_product public.products;
  v_qty integer;
  v_options text[];
  v_unit integer;
  v_lines jsonb := '[]'::jsonb;
  v_order_id uuid;
  v_number text;
  v_created timestamptz;
BEGIN
  IF v_service IS NULL OR v_service NOT IN ('dine_in', 'takeaway', 'delivery') THEN
    RAISE EXCEPTION 'Mode de service invalide.' USING ERRCODE = '22023';
  END IF;
  IF v_payment IS NULL OR v_payment NOT IN ('cash', 'wave', 'orange_money') THEN
    RAISE EXCEPTION 'Moyen de paiement invalide.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p->'items') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p->'items') = 0
     OR jsonb_array_length(p->'items') > 30 THEN
    RAISE EXCEPTION 'Le panier doit contenir entre 1 et 30 lignes.' USING ERRCODE = '22023';
  END IF;

  IF v_service = 'dine_in' THEN
    v_table := (p->>'table_number')::integer;
    IF NOT EXISTS (SELECT 1 FROM restaurant_tables WHERE table_number = v_table AND is_active) THEN
      RAISE EXCEPTION 'Table % inconnue.', v_table USING ERRCODE = '22023';
    END IF;
  ELSIF v_service = 'delivery' THEN
    v_lat := (p->>'delivery_lat')::double precision;
    v_lng := (p->>'delivery_lng')::double precision;
    -- Grand Dakar et alentours (au-delà, la livraison n'est pas assurée)
    IF v_lat IS NULL OR v_lng IS NULL OR v_lat NOT BETWEEN 14.5 AND 15.0 OR v_lng NOT BETWEEN -17.6 AND -17.0 THEN
      RAISE EXCEPTION 'Adresse de livraison hors zone.' USING ERRCODE = '22023';
    END IF;
    IF length(regexp_replace(v_phone, '\D', '', 'g')) < 7 THEN
      RAISE EXCEPTION 'Téléphone obligatoire pour une livraison.' USING ERRCODE = '22023';
    END IF;
    v_fee := dakar_delivery_fee(v_lat, v_lng);
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Quantité invalide.' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_product FROM products WHERE id = (v_item->>'product_id')::uuid;
    IF NOT FOUND OR NOT v_product.is_available THEN
      RAISE EXCEPTION 'Un plat du panier n''est plus disponible.' USING ERRCODE = '22023';
    END IF;
    v_options := ARRAY(SELECT jsonb_array_elements_text(coalesce(v_item->'options', '[]'::jsonb)));
    v_unit := compute_line_unit_price(v_product, v_options);
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id, 'product_name', v_product.name,
      'quantity', v_qty, 'unit_price_fcfa', v_unit, 'selected_options', to_jsonb(v_options));
  END LOOP;

  v_number := 'STC-' || nextval('order_number_seq');
  INSERT INTO orders (
    order_number, service_type, table_number, pickup_time, customer_name, customer_phone,
    delivery_address_text, delivery_landmark, delivery_lat, delivery_lng, delivery_fee_fcfa,
    payment_method, payment_status, order_status, notes, total_fcfa, source
  ) VALUES (
    v_number, v_service, v_table,
    CASE WHEN v_service = 'takeaway' THEN left(p->>'pickup_time', 60) END,
    coalesce(nullif(v_name, ''), CASE v_service WHEN 'dine_in' THEN 'Table ' || v_table ELSE 'Client Chicken Street' END),
    v_phone,
    CASE WHEN v_service = 'delivery' THEN left(coalesce(p->>'delivery_address_text', 'Dakar'), 200) END,
    CASE WHEN v_service = 'delivery' THEN left(p->>'delivery_landmark', 200) END,
    v_lat, v_lng, v_fee,
    v_payment, 'pending', 'pending',
    nullif(left(trim(coalesce(p->>'notes', '')), 300), ''),
    v_subtotal + v_fee, 'online'
  ) RETURNING id, created_at INTO v_order_id, v_created;

  INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price_fcfa, selected_options)
  SELECT v_order_id, (l->>'product_id')::uuid, l->>'product_name', (l->>'quantity')::integer,
         (l->>'unit_price_fcfa')::integer, l->'selected_options'
  FROM jsonb_array_elements(v_lines) l;

  RETURN jsonb_build_object(
    'id', v_order_id, 'order_number', v_number, 'created_at', v_created,
    'delivery_fee_fcfa', v_fee, 'total_fcfa', v_subtotal + v_fee, 'items', v_lines);
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Suivi d'une commande par son identifiant (UUID secret, impossible à deviner)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_order_tracking(p_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', o.id, 'order_number', o.order_number, 'service_type', o.service_type,
    'table_number', o.table_number, 'pickup_time', o.pickup_time,
    'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
    'delivery_address_text', o.delivery_address_text, 'delivery_landmark', o.delivery_landmark,
    'delivery_lat', o.delivery_lat, 'delivery_lng', o.delivery_lng,
    'delivery_fee_fcfa', o.delivery_fee_fcfa, 'payment_method', o.payment_method,
    'payment_status', o.payment_status, 'order_status', o.order_status, 'notes', o.notes,
    'total_fcfa', o.total_fcfa, 'created_at', o.created_at, 'source', o.source,
    'discount_fcfa', o.discount_fcfa,
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id, 'order_id', i.order_id, 'product_id', i.product_id,
        'product_name', i.product_name, 'quantity', i.quantity,
        'unit_price_fcfa', i.unit_price_fcfa, 'selected_options', i.selected_options)
        ORDER BY i.created_at)
      FROM order_items i WHERE i.order_id = o.id), '[]'::jsonb))
  FROM orders o
  WHERE o.id = p_id;
$$;

-- ----------------------------------------------------------------------------
-- 3. Commande caisse (staff) : commande + lignes + paiements, tout ou rien
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_pos_order(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session uuid := (p->>'cash_session_id')::uuid;
  v_service text := p->>'service_type';
  v_table integer;
  v_deferred boolean := coalesce((p->>'defer_payment')::boolean, false);
  v_item jsonb;
  v_product public.products;
  v_qty integer;
  v_options text[];
  v_note text;
  v_unit integer;
  v_subtotal integer := 0;
  v_lines jsonb := '[]'::jsonb;
  v_disc_type text := p->'discount'->>'type';
  v_disc_value numeric := (p->'discount'->>'value')::numeric;
  v_disc_reason text := trim(coalesce(p->'discount'->>'reason', ''));
  v_discount integer := 0;
  v_total integer;
  v_pay jsonb;
  v_paid integer := 0;
  v_methods integer := 0;
  v_method text := 'cash';
  v_order_id uuid;
  v_number text;
  v_created timestamptz;
BEGIN
  IF NOT is_staff(ARRAY['admin', 'cuisine']) THEN
    RAISE EXCEPTION 'Accès réservé au staff caisse.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM cash_sessions WHERE id = v_session AND status = 'open') THEN
    RAISE EXCEPTION 'Ouvrez la caisse avant d''encaisser.' USING ERRCODE = '22023';
  END IF;
  IF v_service IS NULL OR v_service NOT IN ('dine_in', 'takeaway') THEN
    RAISE EXCEPTION 'Mode de service invalide.' USING ERRCODE = '22023';
  END IF;
  IF v_service = 'dine_in' THEN
    v_table := (p->>'table_number')::integer;
    IF v_table IS NULL OR v_table <= 0 THEN
      RAISE EXCEPTION 'Choisissez un numéro de table.' USING ERRCODE = '22023';
    END IF;
  ELSIF v_deferred THEN
    RAISE EXCEPTION 'Seule une commande sur place peut rester sur l''addition.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'items') = 0 THEN
    RAISE EXCEPTION 'Le ticket est vide.' USING ERRCODE = '22023';
  END IF;

  -- Lignes : prix recalculés depuis le menu (la caisse ne fixe pas les prix)
  FOR v_item IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 99 THEN
      RAISE EXCEPTION 'Quantité invalide.' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_product FROM products WHERE id = (v_item->>'product_id')::uuid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Plat inconnu.' USING ERRCODE = '22023';
    END IF;
    v_options := ARRAY(SELECT jsonb_array_elements_text(coalesce(v_item->'options', '[]'::jsonb)));
    v_unit := compute_line_unit_price(v_product, v_options);
    v_note := nullif(left(trim(coalesce(v_item->>'note', '')), 80), '');
    IF v_note IS NOT NULL THEN
      v_options := v_options || ('Note : ' || v_note);
    END IF;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id, 'product_name', v_product.name,
      'quantity', v_qty, 'unit_price_fcfa', v_unit, 'selected_options', to_jsonb(v_options));
  END LOOP;

  -- Remise : mêmes règles que validateDiscount / computeDiscountAmount (caisse.ts)
  IF v_disc_type IS NOT NULL THEN
    IF v_disc_type NOT IN ('percent', 'fixed') OR v_disc_value IS NULL OR v_disc_value <= 0 THEN
      RAISE EXCEPTION 'Remise invalide.' USING ERRCODE = '22023';
    END IF;
    IF v_disc_type = 'percent' AND v_disc_value > 100 THEN
      RAISE EXCEPTION 'Une remise en %% ne peut pas dépasser 100 %%.' USING ERRCODE = '22023';
    END IF;
    IF v_disc_type = 'fixed' AND (v_disc_value <> trunc(v_disc_value) OR v_disc_value > v_subtotal) THEN
      RAISE EXCEPTION 'Remise en FCFA invalide.' USING ERRCODE = '22023';
    END IF;
    IF length(v_disc_reason) < 3 THEN
      RAISE EXCEPTION 'Le motif de la remise est obligatoire.' USING ERRCODE = '22023';
    END IF;
    v_discount := CASE WHEN v_disc_type = 'percent'
                       THEN round(v_subtotal * v_disc_value / 100)::integer
                       ELSE v_disc_value::integer END;
    v_discount := least(greatest(v_discount, 0), v_subtotal);
  END IF;
  v_total := v_subtotal - v_discount;

  -- Paiements nets (après monnaie rendue) : leur somme doit égaler le total
  IF NOT v_deferred THEN
    FOR v_pay IN SELECT * FROM jsonb_array_elements(coalesce(p->'payments', '[]'::jsonb)) LOOP
      IF v_pay->>'method' NOT IN ('cash', 'wave', 'orange_money')
         OR (v_pay->>'amount_fcfa')::integer IS NULL OR (v_pay->>'amount_fcfa')::integer <= 0 THEN
        RAISE EXCEPTION 'Paiement invalide.' USING ERRCODE = '22023';
      END IF;
      v_paid := v_paid + (v_pay->>'amount_fcfa')::integer;
      v_methods := v_methods + 1;
      v_method := v_pay->>'method';
    END LOOP;
    IF v_paid <> v_total THEN
      RAISE EXCEPTION 'Le total a changé (% FCFA) : le menu a peut-être été modifié, rechargez la caisse.', v_total
        USING ERRCODE = '22023';
    END IF;
    IF v_methods > 1 THEN v_method := 'mixed'; END IF;
  END IF;

  v_number := 'STC-' || nextval('order_number_seq');
  INSERT INTO orders (
    order_number, service_type, table_number, pickup_time, customer_name, customer_phone,
    delivery_fee_fcfa, payment_method, payment_status, order_status, notes, total_fcfa,
    source, discount_fcfa, discount_reason, cash_session_id
  ) VALUES (
    v_number, v_service, v_table,
    CASE WHEN v_service = 'takeaway' THEN 'Comptoir' END,
    coalesce(nullif(left(trim(coalesce(p->>'customer_name', '')), 60), ''),
             CASE WHEN v_service = 'dine_in' THEN 'Table ' || v_table ELSE 'Client Comptoir' END),
    left(trim(coalesce(p->>'customer_phone', '')), 30),
    0, v_method, CASE WHEN v_deferred THEN 'pending' ELSE 'paid' END, 'pending',
    nullif(left(trim(coalesce(p->>'notes', '')), 300), ''),
    v_total, 'pos', v_discount, CASE WHEN v_discount > 0 THEN v_disc_reason END, v_session
  ) RETURNING id, created_at INTO v_order_id, v_created;

  INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price_fcfa, selected_options)
  SELECT v_order_id, (l->>'product_id')::uuid, l->>'product_name', (l->>'quantity')::integer,
         (l->>'unit_price_fcfa')::integer, l->'selected_options'
  FROM jsonb_array_elements(v_lines) l;

  IF NOT v_deferred THEN
    INSERT INTO order_payments (order_id, method, amount_fcfa, cash_session_id)
    SELECT v_order_id, x->>'method', (x->>'amount_fcfa')::integer, v_session
    FROM jsonb_array_elements(coalesce(p->'payments', '[]'::jsonb)) x;
  END IF;

  RETURN jsonb_build_object(
    'id', v_order_id, 'order_number', v_number, 'created_at', v_created,
    'total_fcfa', v_total, 'discount_fcfa', v_discount, 'payment_method', v_method,
    'items', v_lines);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Encaissement d'une table (staff) : verrouille les commandes, vérifie que
--    l'addition n'a pas changé, répartit les paiements, tout ou rien.
--    Répartition identique à allocatePaymentsToOrders (src/lib/tables.ts) :
--    commandes de la plus ancienne à la plus récente, on puise espèces → Wave → OM.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.settle_table(p_table integer, p_expected_due integer, p_payments jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session uuid;
  v_due integer := 0;
  v_paid integer := 0;
  v_pay jsonb;
  v_pool_cash integer := 0;
  v_pool_wave integer := 0;
  v_pool_om integer := 0;
  v_order record;
  v_remaining integer;
  v_take integer;
  v_parts jsonb;
  v_method text;
  v_result jsonb := '[]'::jsonb;
BEGIN
  IF NOT is_staff(ARRAY['admin', 'cuisine']) THEN
    RAISE EXCEPTION 'Accès réservé au staff caisse.' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_session FROM cash_sessions WHERE status = 'open' LIMIT 1;
  IF v_session IS NULL THEN
    RAISE EXCEPTION 'Ouvrez la caisse avant d''encaisser une table.' USING ERRCODE = '22023';
  END IF;

  -- Verrou : un 2e poste qui encaisse la même table attend, puis ne trouve plus rien
  PERFORM 1 FROM orders
  WHERE service_type = 'dine_in' AND table_number = p_table
    AND order_status <> 'cancelled' AND payment_status = 'pending'
  FOR UPDATE;

  SELECT coalesce(sum(total_fcfa), 0) INTO v_due FROM orders
  WHERE service_type = 'dine_in' AND table_number = p_table
    AND order_status <> 'cancelled' AND payment_status = 'pending';
  IF NOT EXISTS (
    SELECT 1 FROM orders WHERE service_type = 'dine_in' AND table_number = p_table
      AND order_status <> 'cancelled' AND payment_status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Rien à encaisser sur cette table (déjà réglée sur un autre poste ?).' USING ERRCODE = '22023';
  END IF;
  IF v_due <> p_expected_due THEN
    RAISE EXCEPTION 'L''addition a changé : % FCFA à encaisser. Actualisez.', v_due USING ERRCODE = '22023';
  END IF;

  FOR v_pay IN SELECT * FROM jsonb_array_elements(coalesce(p_payments, '[]'::jsonb)) LOOP
    IF (v_pay->>'amount_fcfa')::integer IS NULL OR (v_pay->>'amount_fcfa')::integer <= 0 THEN
      RAISE EXCEPTION 'Paiement invalide.' USING ERRCODE = '22023';
    END IF;
    CASE v_pay->>'method'
      WHEN 'cash' THEN v_pool_cash := v_pool_cash + (v_pay->>'amount_fcfa')::integer;
      WHEN 'wave' THEN v_pool_wave := v_pool_wave + (v_pay->>'amount_fcfa')::integer;
      WHEN 'orange_money' THEN v_pool_om := v_pool_om + (v_pay->>'amount_fcfa')::integer;
      ELSE RAISE EXCEPTION 'Moyen de paiement invalide.' USING ERRCODE = '22023';
    END CASE;
    v_paid := v_paid + (v_pay->>'amount_fcfa')::integer;
  END LOOP;
  IF v_paid <> v_due THEN
    RAISE EXCEPTION 'Les paiements (% FCFA) ne correspondent pas à l''addition (% FCFA).', v_paid, v_due
      USING ERRCODE = '22023';
  END IF;

  FOR v_order IN
    SELECT id, total_fcfa FROM orders
    WHERE service_type = 'dine_in' AND table_number = p_table
      AND order_status <> 'cancelled' AND payment_status = 'pending'
    ORDER BY created_at, id
  LOOP
    v_remaining := v_order.total_fcfa;
    v_parts := '[]'::jsonb;
    v_take := least(v_pool_cash, v_remaining);
    IF v_take > 0 THEN
      v_parts := v_parts || jsonb_build_object('method', 'cash', 'amount_fcfa', v_take);
      v_pool_cash := v_pool_cash - v_take; v_remaining := v_remaining - v_take;
    END IF;
    v_take := least(v_pool_wave, v_remaining);
    IF v_take > 0 THEN
      v_parts := v_parts || jsonb_build_object('method', 'wave', 'amount_fcfa', v_take);
      v_pool_wave := v_pool_wave - v_take; v_remaining := v_remaining - v_take;
    END IF;
    v_take := least(v_pool_om, v_remaining);
    IF v_take > 0 THEN
      v_parts := v_parts || jsonb_build_object('method', 'orange_money', 'amount_fcfa', v_take);
      v_pool_om := v_pool_om - v_take; v_remaining := v_remaining - v_take;
    END IF;

    v_method := CASE jsonb_array_length(v_parts)
                  WHEN 0 THEN 'cash'
                  WHEN 1 THEN v_parts->0->>'method'
                  ELSE 'mixed' END;
    UPDATE orders SET payment_status = 'paid', payment_method = v_method, cash_session_id = v_session
    WHERE id = v_order.id;
    INSERT INTO order_payments (order_id, method, amount_fcfa, cash_session_id)
    SELECT v_order.id, x->>'method', (x->>'amount_fcfa')::integer, v_session
    FROM jsonb_array_elements(v_parts) x;

    v_result := v_result || jsonb_build_object(
      'order_id', v_order.id, 'payments', v_parts, 'payment_method', v_method);
  END LOOP;

  RETURN jsonb_build_object('cash_session_id', v_session, 'due_fcfa', v_due, 'orders', v_result);
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Droits d'exécution
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.place_online_order(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_order_tracking(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_pos_order(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.settle_table(integer, integer, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.compute_line_unit_price(public.products, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dakar_delivery_fee(double precision, double precision) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.place_online_order(jsonb) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.get_order_tracking(uuid) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.create_pos_order(jsonb) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.settle_table(integer, integer, jsonb) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.compute_line_unit_price(public.products, text[]) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.dakar_delivery_fee(double precision, double precision) FROM anon, authenticated;

GRANT EXECUTE ON FUNCTION public.place_online_order(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_tracking(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_pos_order(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_table(integer, integer, jsonb) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. RLS : plus aucune lecture ni écriture publique des commandes
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public read orders by id" ON public.orders;
DROP POLICY IF EXISTS "Public read order_items" ON public.order_items;
DROP POLICY IF EXISTS "Public create orders" ON public.orders;
DROP POLICY IF EXISTS "Public create order_items" ON public.order_items;
-- Les insertions passent par les fonctions ci-dessus ; plus d'insertion directe.
DROP POLICY IF EXISTS "Staff create order_payments" ON public.order_payments;

DROP POLICY IF EXISTS "Staff read orders" ON public.orders;
CREATE POLICY "Staff read orders" ON public.orders
  FOR SELECT USING (public.is_staff(ARRAY['admin', 'cuisine', 'livreur']));

DROP POLICY IF EXISTS "Staff read order_items" ON public.order_items;
CREATE POLICY "Staff read order_items" ON public.order_items
  FOR SELECT USING (public.is_staff(ARRAY['admin', 'cuisine', 'livreur']));

-- Le livreur doit voir les paiements de ses courses (cash à collecter)
DROP POLICY IF EXISTS "Staff read order_payments" ON public.order_payments;
CREATE POLICY "Staff read order_payments" ON public.order_payments
  FOR SELECT USING (public.is_staff(ARRAY['admin', 'cuisine', 'livreur']));

-- ----------------------------------------------------------------------------
-- 7. Vidéos : colonnes utilisées par le site (badges, couleur d'accent) qui
--    manquaient en base (l'édition d'une vidéo depuis l'admin échouait).
-- ----------------------------------------------------------------------------
ALTER TABLE public.landing_videos
  ADD COLUMN IF NOT EXISTS highlight_tags TEXT[],
  ADD COLUMN IF NOT EXISTS accent_scheme TEXT;
ALTER TABLE public.landing_videos DROP CONSTRAINT IF EXISTS landing_videos_accent_scheme_check;
ALTER TABLE public.landing_videos
  ADD CONSTRAINT landing_videos_accent_scheme_check
  CHECK (accent_scheme IS NULL OR accent_scheme IN ('amber', 'crimson', 'gold'));
