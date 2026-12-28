# IA_MEMORY.md — Nube & Hilo

Registro vivo de arquitectura, decisiones técnicas, esquema de base de datos, estado de módulos y pendientes.

---

## 1. Información General
- **Proyecto:** Nube & Hilo (E-commerce minimalista de ropa)
- **Repositorio:** `https://github.com/ecy4/tienda-de-ropa.git`
- **Stack:** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM, Lucide React, Leaflet + React Leaflet, Supabase (`@supabase/supabase-js`).

## 2. Identidad Visual
- **Fondo principal:** `#FAF9F6` (blanco roto/crema)
- **Superficies/Tarjetas:** `#FFFFFF` (blanco puro)
- **Texto principal:** `#2D2D2D` (gris carbón suave)
- **Bordes:** `#E5E5E0` (gris piedra)
- **Acentos:** `#D4C5B9` (arena/beige) y `#9CAF88` (verde salvia suave)

## 3. Arquitectura y Decisiones Técnicas
- **Seguridad & RLS:**
  - Los roles (`customer`, `admin`) residen en `public.profiles`, nunca en `user_metadata` editable por el usuario.
  - La función `private.is_admin()` (`SECURITY DEFINER`, esquema `private` no expuesto) valida permisos de administrador sin recursión RLS.
  - El trigger `on_auth_user_created` crea perfiles nuevos siempre con rol `customer`.
  - Los pedidos se crean mediante la función RPC `public.create_order`, que valida precios reales desde `public.products`, verifica stock por talla y descuenta inventario atómicamente en el servidor.
- **Pagos desacoplados:**
  - `/src/services/paymentService.js` abstrae el flujo de pago (`pending` / `paid`) usando `VITE_PAYMENT_PROVIDER` y `VITE_PAYMENT_PUBLIC_KEY` para conectar Wompi, Mercado Pago o Stripe sin acoplar la UI.
- **Modo Demo / Fallback:**
  - Si `.env` no está configurado aún, la tienda puede mostrar un catálogo de ejemplo local para previsualización visual, indicando claramente el estado de conexión con Supabase.

## 4. Esquema de Base de Datos (`supabase/schema.sql`)
- `public.profiles`: `id` (PK -> `auth.users`), `email`, `full_name`, `phone`, `role` (`customer` | `admin`).
- `public.products`: `id`, `name`, `slug`, `description`, `category`, `price`, `sizes`, `stock_by_size` (jsonb), `total_stock` (sincronizado por trigger), `colors` (jsonb), `images` (`text[]`), `is_active`.
- `public.orders`: `id`, `order_number`, `user_id`, `status`, `payment_status`, `payment_provider`, `payment_reference`, `subtotal`, `shipping_cost`, `total`, campos de dirección detallada (`country`, `department`, `city`, `neighborhood`, `address_line`, `address_details`, `contact_phone`) y coordenadas (`latitude`, `longitude`).
- `public.order_items`: `id`, `order_id`, `product_id`, `product_name`, `product_image`, `size`, `color`, `quantity`, `unit_price`, `line_total`.
- **Storage:** Bucket `product-images` (lectura pública; `SELECT`/`INSERT`/`UPDATE`/`DELETE` restringidos a `admin`).

## 5. Estado Actual de los Módulos
- [x] Inicialización de Vite + React + Tailwind CSS v4
- [x] Instalación de dependencias (`lucide-react`, `leaflet`, `react-leaflet`, `@supabase/supabase-js`, `react-router-dom`)
- [x] `supabase/schema.sql`, `.env.example`, `README.md` e `IA_MEMORY.md`
- [ ] Configuración de tema, cliente Supabase, `AuthContext` y `CartContext`
- [ ] Catálogo, carrusel, filtros y Drawer del carrito
- [ ] Checkout, `paymentService.js` y mapa interactivo Leaflet
- [ ] Autenticación e Historial de pedidos del cliente
- [ ] Panel Admin (`/admin`): KPIs, gráfico, CRUD con Storage y gestión de pedidos

## 6. Próximos Pasos
1. Realizar primer commit y push de la estructura base.
2. Configurar estilos base (`index.css`), cliente Supabase y contextos globales (`AuthContext`, `CartContext`).
