-- ============================================================================
-- Nube & Hilo - Esquema de Base de Datos Endurecido (RLS, RPC y Storage)
-- ============================================================================

-- 1. Esquema privado para funciones auxiliares de seguridad (no expuesto en Data API)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

-- 2. Tabla de perfiles de usuario (vinculada a auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  phone text,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Función auxiliar para verificar si el usuario autenticado es admin (sin recursión RLS)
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

-- Trigger de protección contra escalación de privilegios en profiles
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

-- Trigger para crear perfil automáticamente al registrarse (siempre como 'customer')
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

-- 3. Tabla de productos (prendas)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 140),
  slug text UNIQUE,
  description text DEFAULT '' CHECK (char_length(description) <= 2000),
  category text NOT NULL,
  price numeric(12, 2) NOT NULL CHECK (price >= 0),
  sizes text[] NOT NULL DEFAULT ARRAY['XS', 'S', 'M', 'L', 'XL'],
  stock_by_size jsonb NOT NULL DEFAULT '{"XS": 0, "S": 0, "M": 0, "L": 0, "XL": 0}'::jsonb,
  total_stock integer NOT NULL DEFAULT 0 CHECK (total_stock >= 0),
  colors jsonb NOT NULL DEFAULT '[]'::jsonb,
  images text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Trigger para mantener total_stock y updated_at sincronizados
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

-- 4. Tabla de pedidos (orders)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL DEFAULT ('NH-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) BETWEEN 2 AND 120),
  customer_email text NOT NULL,
  status text NOT NULL DEFAULT 'Pendiente'
    CHECK (status IN ('Pendiente', 'En preparación', 'Enviado', 'Entregado', 'Cancelado')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'failed')),
  payment_provider text NOT NULL DEFAULT 'mock',
  payment_reference text,
  subtotal numeric(12, 2) NOT NULL CHECK (subtotal >= 0),
  shipping_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  total numeric(12, 2) NOT NULL CHECK (total >= 0),
  -- Dirección detallada y coordenadas validadas
  country text NOT NULL CHECK (char_length(trim(country)) BETWEEN 2 AND 80),
  department text NOT NULL CHECK (char_length(trim(department)) BETWEEN 2 AND 80),
  city text NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 80),
  neighborhood text NOT NULL CHECK (char_length(trim(neighborhood)) BETWEEN 2 AND 100),
  address_line text NOT NULL CHECK (char_length(trim(address_line)) BETWEEN 4 AND 180),
  address_details text DEFAULT '' CHECK (char_length(address_details) <= 250),
  contact_phone text NOT NULL CHECK (char_length(trim(contact_phone)) BETWEEN 7 AND 30),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Tabla de ítems del pedido (order_items)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  product_image text,
  size text NOT NULL,
  color text,
  quantity integer NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(12, 2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índices recomendados para rendimiento
CREATE INDEX IF NOT EXISTS idx_products_category_active ON public.products (category, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_user_id_created ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);

-- 6. Función RPC segura para crear pedidos:
--    - Nunca confía en precios, totales ni payment_status enviados por el cliente.
--    - Siempre crea la orden con payment_status = 'pending' (la confirmación 'paid' debe
--      ocurrir desde un webhook verificado de la pasarela / Edge Function con service_role).
--    - Agrupa y bloquea filas en orden determinista para evitar sobreventa y deadlocks.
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

  -- Crear orden preliminar (se actualiza subtotal/total antes de retornar dentro de la misma transacción)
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
    'Pendiente',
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

  -- Procesar ítems agregados por (product_id, size, color) en orden determinista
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

    -- Descontar stock atómicamente antes de pasar al siguiente ítem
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

  -- Recalcular envío y total exclusivamente en el servidor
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

REVOKE ALL ON FUNCTION public.create_order FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order TO authenticated;

-- ============================================================================
-- 7. Permisos explícitos de tablas (Data API) + Row Level Security (RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.products, public.product_reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT SELECT ON public.order_items TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_reviews TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Políticas para PROFILES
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

-- Políticas para PRODUCTS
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

-- Políticas para ORDERS (INSERT/DELETE bloqueados directamente; solo vía RPC create_order)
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

-- Políticas para ORDER_ITEMS (solo lectura; escritura únicamente vía RPC create_order)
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

-- ============================================================================
-- 7B. Tabla de Reseñas y Comentarios de Prendas (product_reviews)
-- ============================================================================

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

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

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

-- ============================================================================
-- 8. Supabase Storage: Bucket 'product-images' (restringido a imágenes seguras <= 5MB)
-- ============================================================================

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
