-- ============================================================================
-- Nube & Hilo - Esquema de Base de Datos, RLS, Funciones y Storage (Supabase)
-- ============================================================================

-- 1. Esquema privado para funciones auxiliares de seguridad (evita exposición en Data API)
CREATE SCHEMA IF NOT EXISTS private;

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

-- Función auxiliar para verificar si el usuario autenticado es admin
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
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Tabla de productos (prendas)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE,
  description text DEFAULT '',
  category text NOT NULL,
  price numeric(12, 2) NOT NULL CHECK (price >= 0),
  sizes text[] NOT NULL DEFAULT ARRAY['XS', 'S', 'M', 'L', 'XL'],
  stock_by_size jsonb NOT NULL DEFAULT '{"XS": 0, "S": 0, "M": 0, "L": 0, "XL": 0}'::jsonb,
  total_stock integer NOT NULL DEFAULT 0,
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
  v_val text;
BEGIN
  SELECT COALESCE(SUM(value::integer), 0)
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
  customer_name text NOT NULL,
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
  -- Dirección detallada y coordenadas
  country text NOT NULL,
  department text NOT NULL,
  city text NOT NULL,
  neighborhood text NOT NULL,
  address_line text NOT NULL,
  address_details text DEFAULT '',
  contact_phone text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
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
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(12, 2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índices recomendados para rendimiento
CREATE INDEX IF NOT EXISTS idx_products_category_active ON public.products (category, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_user_id_created ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);

-- 6. Función RPC segura para crear pedidos validando precios y stock desde el servidor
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
  p_payment_status text,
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
  v_order public.orders;
  v_item jsonb;
  v_product public.products;
  v_size text;
  v_qty integer;
  v_current_stock integer;
  v_subtotal numeric(12, 2) := 0;
  v_shipping numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para realizar un pedido.';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.';
  END IF;

  -- Validar precios reales, existencia y stock por talla
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
      AND is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'El producto % no está disponible.', v_item->>'product_id';
    END IF;

    v_size := COALESCE(v_item->>'size', 'M');
    v_qty := COALESCE((v_item->>'quantity')::integer, 0);

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida para %.', v_product.name;
    END IF;

    v_current_stock := COALESCE((v_product.stock_by_size->>v_size)::integer, 0);
    IF v_current_stock < v_qty THEN
      RAISE EXCEPTION 'Stock insuficiente para % en talla %.', v_product.name, v_size;
    END IF;

    v_subtotal := v_subtotal + (v_product.price * v_qty);
  END LOOP;

  -- Envío gratuito a partir de $150.000 COP, de lo contrario $12.000 COP
  v_shipping := CASE WHEN v_subtotal >= 150000 THEN 0 ELSE 12000 END;
  v_total := v_subtotal + v_shipping;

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
    p_customer_name,
    p_customer_email,
    'Pendiente',
    CASE WHEN p_payment_status IN ('pending', 'paid', 'failed') THEN p_payment_status ELSE 'pending' END,
    COALESCE(p_payment_provider, 'mock'),
    p_payment_reference,
    v_subtotal,
    v_shipping,
    v_total,
    p_country,
    p_department,
    p_city,
    p_neighborhood,
    p_address_line,
    COALESCE(p_address_details, ''),
    p_contact_phone,
    p_latitude,
    p_longitude
  )
  RETURNING * INTO v_order;

  -- Insertar ítems y descontar stock
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid;

    v_size := COALESCE(v_item->>'size', 'M');
    v_qty := (v_item->>'quantity')::integer;
    v_current_stock := COALESCE((v_product.stock_by_size->>v_size)::integer, 0);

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
      v_size,
      COALESCE(v_item->>'color', ''),
      v_qty,
      v_product.price,
      v_product.price * v_qty
    );

    UPDATE public.products
    SET stock_by_size = jsonb_set(
      stock_by_size,
      ARRAY[v_size],
      to_jsonb(GREATEST(v_current_stock - v_qty, 0))
    )
    WHERE id = v_product.id;
  END LOOP;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order TO authenticated;

-- ============================================================================
-- 7. Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Políticas para PROFILES
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_admin());

CREATE POLICY "Users can update own non-role fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid()))
  );

CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- Políticas para PRODUCTS
CREATE POLICY "Anyone can view active products"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR private.is_admin());

CREATE POLICY "Admins can insert products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (private.is_admin());

CREATE POLICY "Admins can update products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

CREATE POLICY "Admins can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- Políticas para ORDERS
CREATE POLICY "Customers view own orders and admins view all"
  ON public.orders FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_admin());

CREATE POLICY "Admins can update order status"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- Políticas para ORDER_ITEMS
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
-- 8. Supabase Storage: Bucket 'product-images'
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

CREATE POLICY "Admins can upload product images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND private.is_admin());

CREATE POLICY "Admins can update product images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND private.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND private.is_admin());

CREATE POLICY "Admins can delete product images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND private.is_admin());
