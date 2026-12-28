-- ============================================================================
-- Nube & Hilo - Migración Idempotente (Sin pérdida de datos)
-- Ejecutar en el SQL Editor de Supabase sobre una BD con el esquema anterior.
-- ============================================================================

-- 1. Esquema privado y permisos (anon necesita EXECUTE en private.is_admin() para políticas SELECT públicas)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

-- 2. Asegurar columnas existentes en tablas previas (sin alterar ni borrar datos)
ALTER TABLE IF EXISTS public.profiles
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS document_id text,
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{"newsletter": true, "order_whatsapp": true, "order_email": true}'::jsonb,
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS description text DEFAULT '',
  ADD COLUMN IF NOT EXISTS composition text DEFAULT '',
  ADD COLUMN IF NOT EXISTS fit_notes text DEFAULT '',
  ADD COLUMN IF NOT EXISTS care_instructions text DEFAULT '',
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS sizes text[] NOT NULL DEFAULT ARRAY['XS', 'S', 'M', 'L', 'XL'],
  ADD COLUMN IF NOT EXISTS stock_by_size jsonb NOT NULL DEFAULT '{"XS": 0, "S": 0, "M": 0, "L": 0, "XL": 0}'::jsonb,
  ADD COLUMN IF NOT EXISTS total_stock integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS colors jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS address_details text DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT 'wompi',
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS tracking_number text DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_notes text DEFAULT '',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Estandarizar columna status en public.orders (pending, preparing, shipped, delivered, cancelled)
DO $$
BEGIN
  -- Migrar estados previos en español si existieran
  UPDATE public.orders SET status = 'pending'   WHERE status = 'Pendiente';
  UPDATE public.orders SET status = 'preparing' WHERE status = 'En preparación';
  UPDATE public.orders SET status = 'shipped'   WHERE status IN ('Enviado', 'En camino');
  UPDATE public.orders SET status = 'delivered' WHERE status = 'Entregado';
  UPDATE public.orders SET status = 'cancelled' WHERE status = 'Cancelado';

  ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
  ALTER TABLE public.orders ALTER COLUMN status SET DEFAULT 'pending';
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_status_check
    CHECK (status IN ('pending', 'preparing', 'shipped', 'delivered', 'cancelled'));
END $$;

ALTER TABLE IF EXISTS public.order_items
  ADD COLUMN IF NOT EXISTS product_image text,
  ADD COLUMN IF NOT EXISTS color text;

-- 3. Funciones auxiliares y triggers endurecidos
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT private.is_admin() THEN
    RAISE EXCEPTION 'No tienes permisos para modificar el rol de usuario.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.prevent_role_escalation();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    LEFT(COALESCE(NEW.raw_user_meta_data->>'full_name', ''), 120),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.sync_product_metadata()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_total integer := 0;
BEGIN
  SELECT COALESCE(SUM(GREATEST(value::integer, 0)), 0)
  INTO v_total
  FROM jsonb_each_text(COALESCE(NEW.stock_by_size, '{}'::jsonb));

  NEW.total_stock := GREATEST(v_total, 0);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_product_metadata ON public.products;
CREATE TRIGGER trg_sync_product_metadata
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_metadata();

-- 4. Restricciones de integridad seguras (NOT VALID para no romper filas históricas si existieran)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_latitude_range_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_latitude_range_check
      CHECK (latitude BETWEEN -90 AND 90) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_longitude_range_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_longitude_range_check
      CHECK (longitude BETWEEN -180 AND 180) NOT VALID;
  END IF;
END $$;

-- 5. Eliminar TODAS las sobrecargas previas de public.create_order (evita ERROR 42725)
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS fn_sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'create_order'
  LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS ' || r.fn_sig || ' CASCADE';
  END LOOP;
END $$;

-- Recrear función RPC public.create_order endurecida (14 parámetros, payment_status siempre 'pending')
CREATE OR REPLACE FUNCTION public.create_order(
  p_customer_name text,
  p_customer_email text,
  p_country text,
  p_department text,
  p_city text,
  p_neighborhood text,
  p_address_line text,
  p_address_details text,
  p_contact_phone text,
  p_latitude double precision,
  p_longitude double precision,
  p_payment_provider text,
  p_payment_reference text,
  p_items jsonb
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_user_email text;
  v_order public.orders;
  v_rec record;
  v_product public.products;
  v_current_stock integer;
  v_subtotal numeric(12, 2) := 0;
  v_shipping numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_provider text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para realizar un pedido.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.';
  END IF;

  IF jsonb_array_length(p_items) > 40 THEN
    RAISE EXCEPTION 'Demasiados artículos en un solo pedido.';
  END IF;

  IF p_latitude IS NULL OR p_longitude IS NULL
     OR p_latitude < -90 OR p_latitude > 90
     OR p_longitude < -180 OR p_longitude > 180 THEN
    RAISE EXCEPTION 'Las coordenadas de envío no son válidas.';
  END IF;

  SELECT email INTO v_user_email
  FROM public.profiles
  WHERE id = v_user_id;

  v_provider := CASE
    WHEN p_payment_provider IN ('mock', 'wompi', 'mercadopago', 'stripe') THEN p_payment_provider
    ELSE 'mock'
  END;

  INSERT INTO public.orders (
    user_id,
    customer_name,
    customer_email,
    status,
    payment_status,
    payment_provider,
    payment_reference,
    subtotal,
    shipping_cost,
    total,
    country,
    department,
    city,
    neighborhood,
    address_line,
    address_details,
    contact_phone,
    latitude,
    longitude
  )
  VALUES (
    v_user_id,
    trim(p_customer_name),
    COALESCE(v_user_email, trim(p_customer_email)),
    'pending',
    'pending',
    v_provider,
    LEFT(COALESCE(p_payment_reference, ''), 120),
    0,
    0,
    0,
    trim(p_country),
    trim(p_department),
    trim(p_city),
    trim(p_neighborhood),
    trim(p_address_line),
    LEFT(COALESCE(trim(p_address_details), ''), 250),
    trim(p_contact_phone),
    p_latitude,
    p_longitude
  )
  RETURNING * INTO v_order;

  FOR v_rec IN
    SELECT
      (item->>'product_id')::uuid AS product_id,
      COALESCE(NULLIF(trim(item->>'size'), ''), 'M') AS size,
      LEFT(COALESCE(trim(item->>'color'), ''), 60) AS color,
      SUM((item->>'quantity')::integer) AS quantity
    FROM jsonb_array_elements(p_items) AS item
    GROUP BY 1, 2, 3
    ORDER BY 1, 2
  LOOP
    IF v_rec.quantity IS NULL OR v_rec.quantity <= 0 OR v_rec.quantity > 50 THEN
      RAISE EXCEPTION 'Cantidad inválida para uno de los productos.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_rec.product_id
      AND is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Uno de los productos seleccionados ya no está disponible.';
    END IF;

    v_current_stock := COALESCE((v_product.stock_by_size->>v_rec.size)::integer, 0);
    IF v_current_stock < v_rec.quantity THEN
      RAISE EXCEPTION 'Stock insuficiente para % en talla %.', v_product.name, v_rec.size;
    END IF;

    UPDATE public.products
    SET stock_by_size = jsonb_set(
      stock_by_size,
      ARRAY[v_rec.size],
      to_jsonb(v_current_stock - v_rec.quantity)
    )
    WHERE id = v_product.id;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      product_image,
      size,
      color,
      quantity,
      unit_price,
      line_total
    )
    VALUES (
      v_order.id,
      v_product.id,
      v_product.name,
      COALESCE(v_product.images[1], ''),
      v_rec.size,
      v_rec.color,
      v_rec.quantity,
      v_product.price,
      v_product.price * v_rec.quantity
    );

    v_subtotal := v_subtotal + (v_product.price * v_rec.quantity);
  END LOOP;

  v_shipping := CASE WHEN v_subtotal >= 150000 THEN 0 ELSE 12000 END;
  v_total := v_subtotal + v_shipping;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      shipping_cost = v_shipping,
      total = v_total,
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(
  text, text, text, text, text, text, text, text, text,
  double precision, double precision, text, text, jsonb
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_order(
  text, text, text, text, text, text, text, text, text,
  double precision, double precision, text, text, jsonb
) TO authenticated;

-- 6. Tabla nueva: Reseñas y Comentarios de Prendas (product_reviews)
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 2 AND 80),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  size_bought text CHECK (size_bought IS NULL OR size_bought IN ('XS', 'S', 'M', 'L', 'XL')),
  comment text NOT NULL CHECK (char_length(trim(comment)) BETWEEN 5 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_created
  ON public.product_reviews (product_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_tags_gin
  ON public.products USING GIN (tags);

-- 6B. Libreta de direcciones de usuario (user_addresses)
CREATE TABLE IF NOT EXISTS public.user_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(trim(label)) BETWEEN 2 AND 50),
  recipient_name text NOT NULL CHECK (char_length(trim(recipient_name)) BETWEEN 2 AND 120),
  phone text NOT NULL CHECK (char_length(trim(phone)) BETWEEN 7 AND 30),
  country text NOT NULL DEFAULT 'Colombia',
  department text NOT NULL,
  city text NOT NULL,
  neighborhood text NOT NULL,
  address_line text NOT NULL,
  details text DEFAULT '',
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_addresses_user_id
  ON public.user_addresses (user_id, is_default DESC, created_at DESC);

-- 6C. Preferencias seguras de métodos de pago (NUNCA almacena PAN completo ni CVV)
CREATE TABLE IF NOT EXISTS public.user_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('card', 'nequi', 'daviplata', 'pse')),
  label text NOT NULL CHECK (char_length(trim(label)) BETWEEN 2 AND 80),
  brand text,
  last4 text CHECK (last4 IS NULL OR last4 ~ '^[0-9]{4}$'),
  gateway_token text,
  phone_account text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_payment_methods_user_id
  ON public.user_payment_methods (user_id, is_default DESC, created_at DESC);

-- 6D. Configuración global de la tienda y métodos de pago (store_settings)
CREATE TABLE IF NOT EXISTS public.store_settings (
  key text PRIMARY KEY DEFAULT 'general',
  payment_methods jsonb NOT NULL DEFAULT '[
    {"id":"wompi","label":"Wompi","enabled":true,"description":"Tarjetas, PSE, Nequi y Bancolombia"},
    {"id":"mercadopago","label":"Mercado Pago","enabled":true,"description":"Pagos con tarjeta o saldo Mercado Pago"},
    {"id":"pse","label":"PSE","enabled":true,"description":"Débito directo desde tu banco en Colombia"},
    {"id":"nequi","label":"Nequi","enabled":true,"description":"Pago rápido desde tu cuenta Nequi"},
    {"id":"daviplata","label":"Daviplata","enabled":true,"description":"Pago desde tu celular con Daviplata"},
    {"id":"cards","label":"Tarjetas Débito / Crédito","enabled":true,"description":"Visa, Mastercard y American Express"},
    {"id":"cash_on_delivery","label":"Pago contra entrega","enabled":false,"description":"Paga en efectivo al recibir tu pedido"},
    {"id":"bank_transfer","label":"Transferencia bancaria","enabled":false,"description":"Transferencia directa con comprobante"}
  ]'::jsonb,
  free_shipping_threshold numeric(12, 2) NOT NULL DEFAULT 150000 CHECK (free_shipping_threshold >= 0),
  standard_shipping_cost numeric(12, 2) NOT NULL DEFAULT 12000 CHECK (standard_shipping_cost >= 0),
  whatsapp_number text DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.store_settings (key)
VALUES ('general')
ON CONFLICT (key) DO NOTHING;

-- Columnas CMS y envíos para store_settings (idempotentes)
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS standard_shipping_cost numeric(12, 2) NOT NULL DEFAULT 12000,
  ADD COLUMN IF NOT EXISTS shipping_policy text DEFAULT '',
  ADD COLUMN IF NOT EXISTS hero jsonb NOT NULL DEFAULT '{
    "enabled": true,
    "badge": "Colección Esencial 2026",
    "title": "Siluetas serenas para vestir todos los días.",
    "subtitle": "Prendas confeccionadas en fibras naturales con paleta neutra, cortes limpios y texturas atemporales. Diseñadas para combinar sin esfuerzo y acompañarte por años.",
    "primary_cta_text": "Explorar colección",
    "primary_cta_target": "#catalogo",
    "secondary_cta_enabled": true,
    "secondary_cta_text": "Ver abrigos & capas",
    "secondary_cta_target": "Abrigos",
    "trust_items_enabled": true,
    "trust_items": [
      {"title": "100% Fibras", "subtitle": "Lino y algodón"},
      {"title": "Envío Gratis", "subtitle": "Desde $150.000"},
      {"title": "Entrega Exacta", "subtitle": "Pin en mapa"}
    ],
    "image_url": "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=85",
    "floating_card_enabled": true,
    "floating_card_title": "Cápsula Neutros",
    "floating_card_subtitle": "Arena • Crema • Salvia • Carbón",
    "floating_card_colors": ["#FAF9F6", "#D4C5B9", "#9CAF88", "#2D2D2D"]
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS branding jsonb NOT NULL DEFAULT '{
    "store_name": "Nube & Hilo",
    "initials": "N&H",
    "logo_url": "",
    "announcement_enabled": false,
    "announcement_text": "",
    "footer_description": "Prendas esenciales diseñadas con calma, fibras naturales y siluetas atemporales.",
    "instagram_url": "",
    "tiktok_url": ""
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS categories jsonb NOT NULL DEFAULT '[
    {"name": "Camisas", "enabled": true},
    {"name": "Pantalones", "enabled": true},
    {"name": "Abrigos", "enabled": true},
    {"name": "Vestidos", "enabled": true},
    {"name": "Tejidos", "enabled": true},
    {"name": "Accesorios", "enabled": true}
  ]'::jsonb;

-- 6E. Favoritos de usuario (user_favorites)
CREATE TABLE IF NOT EXISTS public.user_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_user_favorites_user_id
  ON public.user_favorites (user_id, created_at DESC);

-- 6F. Cupones de descuento reales (coupons)
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL CHECK (char_length(trim(code)) BETWEEN 3 AND 40),
  discount_type text NOT NULL DEFAULT 'percent' CHECK (discount_type IN ('percent', 'fixed')),
  discount_value numeric(12, 2) NOT NULL DEFAULT 10 CHECK (discount_value > 0),
  discount_percent integer NOT NULL DEFAULT 10 CHECK (discount_percent BETWEEN 0 AND 90),
  min_subtotal numeric(12, 2) NOT NULL DEFAULT 0 CHECK (min_subtotal >= 0),
  min_purchase numeric(12, 2) NOT NULL DEFAULT 0 CHECK (min_purchase >= 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS discount_type text NOT NULL DEFAULT 'percent',
  ADD COLUMN IF NOT EXISTS discount_value numeric(12, 2) NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS min_purchase numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_uses integer,
  ADD COLUMN IF NOT EXISTS used_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- 7. Permisos explícitos de tablas (Data API) + Políticas RLS
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.products, public.product_reviews, public.store_settings, public.coupons TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products, public.store_settings, public.coupons TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT SELECT, DELETE ON public.order_items TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_addresses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_payment_methods TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.user_favorites TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_admin());

DROP POLICY IF EXISTS "Users can update own non-role fields" ON public.profiles;
CREATE POLICY "Users can update own non-role fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- PRODUCTS
DROP POLICY IF EXISTS "Anyone can view active products" ON public.products;
CREATE POLICY "Anyone can view active products"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR private.is_admin());

DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
CREATE POLICY "Admins can insert products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins can update products" ON public.products;
CREATE POLICY "Admins can update products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
CREATE POLICY "Admins can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- ORDERS
DROP POLICY IF EXISTS "Customers view own orders and admins view all" ON public.orders;
CREATE POLICY "Customers view own orders and admins view all"
  ON public.orders FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin());

DROP POLICY IF EXISTS "Admins can update order status" ON public.orders;
CREATE POLICY "Admins can update order status"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins can delete orders" ON public.orders;
CREATE POLICY "Admins can delete orders"
  ON public.orders FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- RPC segura: el cliente solo puede pasar sus propios pedidos de 'pending' a 'cancelled'
CREATE OR REPLACE FUNCTION public.cancel_my_order(p_order_id uuid)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_order public.orders;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para cancelar un pedido.';
  END IF;

  UPDATE public.orders
  SET status = 'cancelled',
      updated_at = now()
  WHERE id = p_order_id
    AND user_id = v_uid
    AND status = 'pending'
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solo puedes cancelar tus propios pedidos que aún estén en estado Pendiente.';
  END IF;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_my_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_my_order(uuid) TO authenticated;

-- ORDER_ITEMS
DROP POLICY IF EXISTS "Customers view own order items and admins view all" ON public.order_items;
CREATE POLICY "Customers view own order items and admins view all"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = (SELECT auth.uid()) OR private.is_admin())
    )
  );

DROP POLICY IF EXISTS "Admins can delete order items" ON public.order_items;
CREATE POLICY "Admins can delete order items"
  ON public.order_items FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- PRODUCT_REVIEWS
DROP POLICY IF EXISTS "Anyone can view product reviews" ON public.product_reviews;
CREATE POLICY "Anyone can view product reviews"
  ON public.product_reviews FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert own reviews" ON public.product_reviews;
CREATE POLICY "Authenticated users can insert own reviews"
  ON public.product_reviews FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Authors or admins can update reviews" ON public.product_reviews;
CREATE POLICY "Authors or admins can update reviews"
  ON public.product_reviews FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = user_id OR private.is_admin());

DROP POLICY IF EXISTS "Authors or admins can delete reviews" ON public.product_reviews;
CREATE POLICY "Authors or admins can delete reviews"
  ON public.product_reviews FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin());

-- USER_ADDRESSES (estricto: cada usuario solo gestiona sus propias direcciones)
DROP POLICY IF EXISTS "Users manage own addresses select" ON public.user_addresses;
CREATE POLICY "Users manage own addresses select"
  ON public.user_addresses FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own addresses insert" ON public.user_addresses;
CREATE POLICY "Users manage own addresses insert"
  ON public.user_addresses FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own addresses update" ON public.user_addresses;
CREATE POLICY "Users manage own addresses update"
  ON public.user_addresses FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own addresses delete" ON public.user_addresses;
CREATE POLICY "Users manage own addresses delete"
  ON public.user_addresses FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- USER_PAYMENT_METHODS (estricto: cada usuario solo gestiona sus propios métodos)
DROP POLICY IF EXISTS "Users manage own payment methods select" ON public.user_payment_methods;
CREATE POLICY "Users manage own payment methods select"
  ON public.user_payment_methods FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own payment methods insert" ON public.user_payment_methods;
CREATE POLICY "Users manage own payment methods insert"
  ON public.user_payment_methods FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own payment methods update" ON public.user_payment_methods;
CREATE POLICY "Users manage own payment methods update"
  ON public.user_payment_methods FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own payment methods delete" ON public.user_payment_methods;
CREATE POLICY "Users manage own payment methods delete"
  ON public.user_payment_methods FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- STORE_SETTINGS (lectura pública; escritura estrictamente solo admin)
DROP POLICY IF EXISTS "Anyone can read store settings" ON public.store_settings;
CREATE POLICY "Anyone can read store settings"
  ON public.store_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert store settings" ON public.store_settings;
CREATE POLICY "Admins can insert store settings"
  ON public.store_settings FOR INSERT
  TO authenticated
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins can update store settings" ON public.store_settings;
CREATE POLICY "Admins can update store settings"
  ON public.store_settings FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins can delete store settings" ON public.store_settings;
CREATE POLICY "Admins can delete store settings"
  ON public.store_settings FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- USER_FAVORITES (cada usuario solo gestiona sus propios favoritos)
DROP POLICY IF EXISTS "Users read own favorites" ON public.user_favorites;
CREATE POLICY "Users read own favorites"
  ON public.user_favorites FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own favorites" ON public.user_favorites;
CREATE POLICY "Users insert own favorites"
  ON public.user_favorites FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own favorites" ON public.user_favorites;
CREATE POLICY "Users delete own favorites"
  ON public.user_favorites FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- COUPONS (lectura pública de cupones activos; CRUD solo admin)
DROP POLICY IF EXISTS "Anyone can view active coupons" ON public.coupons;
CREATE POLICY "Anyone can view active coupons"
  ON public.coupons FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR private.is_admin());

DROP POLICY IF EXISTS "Admins manage coupons insert" ON public.coupons;
CREATE POLICY "Admins manage coupons insert"
  ON public.coupons FOR INSERT
  TO authenticated
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins manage coupons update" ON public.coupons;
CREATE POLICY "Admins manage coupons update"
  ON public.coupons FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Admins manage coupons delete" ON public.coupons;
CREATE POLICY "Admins manage coupons delete"
  ON public.coupons FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- 8. Storage: Bucket 'product-images' (límite 5 MB y MIME seguros)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read access for product images" ON storage.objects;
CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
CREATE POLICY "Admins can upload product images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND private.is_admin());

DROP POLICY IF EXISTS "Admins can update product images" ON storage.objects;
CREATE POLICY "Admins can update product images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND private.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND private.is_admin());

DROP POLICY IF EXISTS "Admins can delete product images" ON storage.objects;
CREATE POLICY "Admins can delete product images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND private.is_admin());

-- Bucket 'store-assets' para logo y banner del CMS (lectura pública, escritura solo admin)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'store-assets',
  'store-assets',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read access for store assets" ON storage.objects;
CREATE POLICY "Public read access for store assets"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'store-assets');

DROP POLICY IF EXISTS "Admins can upload store assets" ON storage.objects;
CREATE POLICY "Admins can upload store assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'store-assets' AND private.is_admin());

DROP POLICY IF EXISTS "Admins can update store assets" ON storage.objects;
CREATE POLICY "Admins can update store assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'store-assets' AND private.is_admin())
  WITH CHECK (bucket_id = 'store-assets' AND private.is_admin());

DROP POLICY IF EXISTS "Admins can delete store assets" ON storage.objects;
CREATE POLICY "Admins can delete store assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'store-assets' AND private.is_admin());

-- Recargar caché de esquema de PostgREST
NOTIFY pgrst, 'reload schema';
