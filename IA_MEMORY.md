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
  - `src/services/paymentService.js` abstrae el flujo de pago (`pending` / `paid`) usando `VITE_PAYMENT_PROVIDER` y `VITE_PAYMENT_PUBLIC_KEY` para conectar Wompi, Mercado Pago o Stripe sin acoplar la UI.
- **Mapas Interactivos (`LocationMap.jsx`, `AddressFormWithMap.jsx` y `geocodingService.js`):**
  - Capa base gratuita de **OpenStreetMap** (`tile.openstreetmap.org`, sin API key en Vercel) con filtro CSS suave (`.leaflet-tile-pane`), marcador personalizado (`#2D2D2D` / `#9CAF88`) y confirmación limpia (*"Ubicación fijada en el mapa ✓"*) ocultando coordenadas crudas al cliente.
  - Componente compartido **Mapa Primero** (`AddressFormWithMap.jsx`) usado en `/cuenta?section=direcciones` y `/checkout`, con selectores en cascada de los **32 departamentos de Colombia + Bogotá D.C.** (`src/data/colombiaLocations.js`) sincronizados con Nominatim, País fijo en `Colombia`, teléfono colombiano con prefijo `+57` fijo y validación de 10 dígitos, y estado de carga coherente en `LocationMap.jsx`.
  - Geocodificación directa de direcciones colombianas con **ArcGIS World Geocoder** (`geocodeColombianAddress`, sin API key, conservando `#` y `-`, `score >= 80`, priorizando la ciudad elegida y usado también en el buscador del mapa), con **Nominatim** como respaldo automático y para geocodificación inversa (GPS/pin), preservando la dirección escrita al arrastrar el pin manualmente (`source === 'pin'`), más zoom fluido con rueda del mouse (`scrollWheelZoom`, `doubleClickZoom`, `zoomSnap={0.5}`, `wheelPxPerZoomLevel={60}`).
- **Enrutamiento y Navegación SPA:**
  - `vercel.json` redirige cualquier ruta interna (`/(.*)`) a `/index.html` para evitar 404 en recargas en Vercel.
  - Ruta `/search` renderiza `CatalogPage` enfocando automáticamente el buscador y leyendo `?q=`.
  - Ruta comodín `path="*"` renderiza `NotFoundPage.jsx` (404 elegante con enlaces a `/` y `/search`).
  - Filtros del catálogo (`q`, `category`, `sort`, `max`) y pestañas de `/admin` (`tab`) sincronizados mediante `useSearchParams` para soporte real de los botones Atrás / Adelante del navegador.
- **Persistencia 100% real en Supabase (Cero Mocks):**
  - Se eliminó `src/data/mockProducts.js`, reseñas demo, cupones hardcodeados, simulación de pagos aprobados y fallbacks de `localStorage` para entidades de base de datos.
  - Todas las entidades (`products`, `product_reviews`, `orders`, `order_items`, `profiles`, `user_addresses`, `user_payment_methods`, `user_favorites`, `store_settings`, `coupons`) se consultan y persisten directamente en Supabase (PostgreSQL + RLS + Storage).
  - Si una tabla está vacía, se muestra un estado vacío limpio (con acceso a `/admin` para crear la primera prenda); si hay error de conexión/RLS, se muestra el error real en la UI.

## 4. Estructura de Módulos (`src/`)
- `src/lib/supabase.js` — Cliente Supabase y bandera `isSupabaseConfigured`.
- `src/context/AuthContext.jsx` — Sesión, perfil con `.select('*')` + fallback mínimo (`id, email, full_name, phone, role`) para no romper `isAdmin` si faltan columnas migradas, `signIn`, `signUp`, `signOut`.
- `src/context/CartContext.jsx` — Carrito persistente en `localStorage`, drawer y cálculo de envío.
- `src/services/productService.js` — Lectura de catálogo, `getProductById`, `getRelatedProducts`, CRUD admin y subida de imágenes a Storage (`product-images`).
- `src/services/reviewService.js` — Lectura, creación y borrado de reseñas en `product_reviews` (con fallback demo local y validación UUID/sanitización).
- `src/services/orderService.js` — Creación de órdenes vía RPC `create_order`, historial y actualización de estado.
- `src/services/paymentService.js` — Pasarela desacoplada (`mock`, `wompi`, `mercadopago`, `stripe`).
- `src/pages/CatalogPage.jsx` — Hero editorial dividido, buscador, filtros sincronizados con URL y grid con `ProductCard` estilizado.
- `src/context/StoreSettingsContext.jsx` — Hook `useStoreSettings()` que carga y persiste `public.store_settings` (métodos de pago globales activos, `free_shipping_threshold`, `whatsapp_number`) con fallback en `localStorage`.
- `src/context/WishlistContext.jsx` — Lista de deseos (favoritos) persistida en `localStorage`, accesible desde tarjetas, detalle de prenda y `/cuenta?section=favoritos`.
- `src/components/SizeGuideModal.jsx` — Guía de tallas dinámica estándar Colombia (detecta categoría: Superior/Vestidos con equivalencia CO, Pantalones, Zapatos CO/EU/cm, Joyería/Accesorios + guía *"¿Cómo medirte?"*).
- `src/pages/ProductDetailPage.jsx` — Soporta `/producto/:id` y `/producto/:slug`, encuadre `aspect-[4/5]` edge-to-edge (`absolute inset-0 object-cover object-top`), botón *Comprar ahora*, favoritos, compartir (copiar enlace + WhatsApp), barra de confianza de pago dinámica, acordeón *Tela, Calce y Cuidados* 100% real desde `products` (`composition`, `fit_notes`, `care_instructions`, oculto si están vacíos) y acordeón *Envíos y Cambios* conectado a `store_settings.shipping_policy` y `free_shipping_threshold`.
- `src/services/storeAssetService.js` — Subida segura (validación MIME sin SVG, máx. 5 MB) de imágenes del banner Hero y logo al bucket `store-assets` en Supabase Storage.
- `src/components/admin/StorefrontCmsPanel.jsx` — Editor CMS completo en `/admin?tab=appearance` (Hero con vista previa en vivo, Marca/Header/Footer y Gestor de Categorías) conectado 100% a `public.store_settings`.
- `src/components/SearchAutocomplete.jsx` — Buscador con autocompletado sin tildes, etiquetas (`tags`) e historial en `localStorage`.
- `src/pages/CartPage.jsx` — Carrito completo (`/carrito`) con cambio de talla/cantidad, *Guardar para después*, cupones (`BIENVENIDA10`, `NUBE15`) y recomendaciones.
- `src/pages/AccountPage.jsx` — Centro de cuenta (`/cuenta`) estilo Amazon/Mercado Libre con pestañas sincronizadas en URL (`perfil`, `direcciones`, `pagos`, `seguridad`).
- `src/pages/CheckoutPage.jsx` — Formulario de dirección detallada, mapa interactivo y pago.
- `src/pages/AuthPage.jsx` — Registro e inicio de sesión con Supabase Auth.
- `src/pages/OrdersPage.jsx` — Historial de pedidos protegido con mapa de entrega.
- `src/pages/AdminDashboard.jsx` — KPIs, gráfico de ingresos, CRUD de prendas y control de pedidos.

## 5. Estado Actual de los Módulos
- [x] Inicialización de Vite + React + Tailwind CSS v4
- [x] Instalación de dependencias (`lucide-react`, `leaflet`, `react-leaflet`, `@supabase/supabase-js`, `react-router-dom`)
- [x] `supabase/schema.sql`, `.env.example`, `README.md` e `IA_MEMORY.md`
- [x] Configuración de tema, cliente Supabase, `AuthContext` y `CartContext`
- [x] Catálogo, carrusel, filtros y Drawer del carrito
- [x] Checkout, `paymentService.js` y mapa interactivo Leaflet
- [x] Autenticación e Historial de pedidos del cliente
- [x] Panel Admin (`/admin`): KPIs, gráfico, CRUD con Storage y gestión de pedidos
- [x] Vista de Detalle de Prenda (`/producto/:id`), Guía de Tallas, Prendas Relacionadas y Reseñas (`public.product_reviews` con RLS)
- [x] Optimización Desktop (`max-w-[1440px]`, grid 4 columnas en `xl`, Hero 6/6) y Mobile-first (menú hamburguesa en drawer, categorías con scroll horizontal suave, botones táctiles `>= 44px`, tablas `overflow-x-auto` y `overflow-x-hidden` global)
- [x] Buscador inteligente con `tags` (índice GIN), autocompletado, historial y etiquetas populares en desplegable al hacer foco; barra minimalista estilo COS/Zara sobre `#FAF9F6` con pestañas de categorías y popover/drawer de filtros (precio, talla, color, etiquetas) sincronizado con URL (`q`, `category`, `tag`, `size`, `color`, `max`, `sort`)
- [x] Carrito completo (`/carrito` + Drawer) con *Guardar para después*, cupones y recomendaciones
- [x] Centro de Cuenta (`/cuenta`) con perfil, múltiples direcciones en mapa (`user_addresses`), métodos de pago seguros (`user_payment_methods`), favoritos y seguridad/preferencias
- [x] Eliminación total de mocks, datos demo y pagos simulados; persistencia 100% real en Supabase (`user_favorites`, `coupons`, `store_settings`, `products`, `product_reviews`, `orders`)
- [x] Panel Admin (`/admin`) completo en 7 pestañas (`Resumen`, `Prendas`, `Pedidos`, `Cupones`, `Apariencia` CMS, `Reseñas` moderación, `Pagos y Envíos`) 100% persistido en Supabase (`coupons`, `product_reviews`, `store_settings` y `store-assets`)
- [x] Módulo de Gestión y Preparación de Pedidos (`OrdersAdminPanel.jsx`): separado en 2 vistas con contadores en vivo (**Por entregar**: `pending`, `preparing`, `shipped` con orden alternable más antiguos/recientes primero; **Entregados e Historial**: `delivered`, `cancelled` ordenados más recientes primero), sub-filtros por estado, buscador en ambas vistas, transición automática con aviso al entregar/cancelar, método de pago real (sin `MOCK`), eliminación permanente solo para `admin` (`DELETE` RLS en `orders` y `order_items`), cancelación de pedidos `pending` por el cliente vía RPC segura `public.cancel_my_order`, Drawer de preparación (checklist de empaque, WhatsApp directo, mapa Leaflet + enlace *"Ver en Google Maps"*, número de guía `tracking_number` y nota interna `admin_notes`) y sincronización en vivo con barra de progreso en `/mis-pedidos`

## 6. Auditoría AppSec y Endurecimiento (Completado + Refuerzo PCI-DSS y Datos)
- **RLS, RPC y Protección PCI-DSS en Base de Datos (`supabase/migration_update.sql`):**
  - `supabase/migration_update.sql`: Migración **idempotente** (sin pérdida de datos). Incluye bloque `DO $$ ... END $$;` que elimina sobrecargas previas de `public.create_order` (evita `ERROR 42725`), `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` y `DROP POLICY IF EXISTS`.
  - **Cierre de enumeración de cupones:** Se revocó `SELECT` público en `public.coupons` (lectura de tabla exclusiva para `private.is_admin()`) y se creó el RPC `public.validate_coupon(p_code, p_subtotal)` que valida coincidencia exacta sin revelar otros códigos ni contadores internos.
  - **`public.create_order` blindado de extremo a extremo:**
    - Siempre inserta órdenes en `'pending'` (confirmación `'paid'` reservada para webhooks firmados en servidor con `service_role`).
    - Valida en servidor que `p_payment_provider` coincida con un método realmente habilitado (`enabled = true`) en `public.store_settings`.
    - Lee `free_shipping_threshold` y `standard_shipping_cost` reales desde `public.store_settings`, bloquea stock con `FOR UPDATE`, valida y descuenta `p_coupon_code` atómicamente (`used_count + 1`), y guarda `coupon_code` + `discount_amount`.
  - **Prevención de agotamiento de inventario (`public.cancel_my_order`):** Al cancelar un pedido `pending`, restaura el stock por talla en `public.products` y libera el uso del cupón (`used_count - 1`).
  - **Protección PCI-DSS en `public.user_payment_methods`:**
    - Trigger `private.enforce_payment_method_security()` que bloquea secuencias de 12–19 dígitos (PAN de tarjeta) en cualquier campo, valida franquicias permitidas, enmascara celulares de Nequi/Daviplata (`300 ••• 4567`) para minimizar PII en reposo e impide que clientes manipulen `gateway_token`.
    - Privilegios a nivel de columna (`GRANT SELECT/INSERT/UPDATE` explícitos excluyendo `gateway_token` para `authenticated`).
  - **Protección de PII en `public.profiles`:** Trigger `private.prevent_role_escalation` endurecido para impedir cambio de `id`, escalación de `role`, suplantación de `email`, inyección de PANs y bombas JSON en `preferences` (máx. 1 KB).
- **Frontend, Pagos, PII y Cabeceras HTTP (`src/utils/security.js`, `paymentService.js`, `accountService.js`, `vercel.json`):**
  - **Guardia anti-llaves secretas (`isLikelySecretKey`):** `src/lib/supabase.js` y `src/services/paymentService.js` fallan en modo cerrado (*fail-closed*) si por error se configura una llave privada (`service_role`, `sb_secret_`, `prv_`, `sk_`, `whsec_`) en `VITE_*`, y exigen HTTPS fuera de `localhost`.
  - **Referencias seguras y anti-autofill:** Referencias de pago generadas con `crypto.randomUUID()`, `autoComplete="off"` en `last4`, enmascaramiento de cuentas móviles antes de enviar a red, lista blanca de `preferences` y política de contraseña fuerte (mín. 8 caracteres con letras y números).
  - **Sanitización de `localStorage`:** `CartContext.jsx` valida UUID, precios, tallas, cantidades e imágenes (`sanitizeImageUrl`) al hidratar el carrito, y `signOut()` limpia búsquedas recientes en dispositivos compartidos.
  - **Cabeceras HTTP en `vercel.json`:** `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` y `Permissions-Policy`.

## 7. Próximos Pasos (Configuración del usuario)
1. Crear proyecto en Supabase y ejecutar `supabase/schema.sql`.
2. Copiar `.env.example` a `.env` con las credenciales reales.
3. Promover el usuario administrador en `public.profiles`.
