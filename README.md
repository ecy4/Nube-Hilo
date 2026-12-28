# Nube & Hilo — Tienda de Ropa Minimalista

**Nube & Hilo** es una plataforma de comercio electrónico moderna y minimalista diseñada para la venta de prendas esenciales, atemporales y de alta calidad. Construida con una estética serena (blanco roto `#FAF9F6`, arena `#D4C5B9`, salvia `#9CAF88` y carbón `#2D2D2D`), ofrece una experiencia fluida tanto para clientes como para administradores.

---

## Stack Tecnológico

- **Frontend:** React 19 + Vite
- **Estilos:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Enrutamiento:** React Router DOM
- **Iconografía:** Lucide React
- **Mapas Interactivos:** Leaflet + React Leaflet (OpenStreetMap)
- **Backend as a Service:** Supabase (Auth, PostgreSQL con RLS, Storage)

---

## Funcionalidades Principales

### Cliente
- **Catálogo y Buscador Inteligente (`/search`):** Grid responsivo (hasta 4 columnas en escritorio) con autocompletado sin distinción de tildes, búsqueda por etiquetas (`tags`), chips populares, historial reciente en `localStorage` y filtros sincronizados con la URL.
- **Vista de Detalle (`/producto/:id`):** Galería `3:4`, guía de tallas, cuidados, prendas relacionadas y reseñas verificadas (`product_reviews`).
- **Carrito Completo (Drawer + `/carrito`):** Cambio de talla y cantidad en línea, *Guardar para después*, cupones de descuento (`BIENVENIDA10`, `NUBE15`), barra de envío gratis y recomendaciones *"Te podría interesar"*.
- **Centro de Cuenta (`/cuenta`):** Gestión de perfil, libreta de múltiples direcciones con mapa Leaflet (seleccionables en 1 clic en checkout), preferencias seguras de pago (tarjeta con últimos 4 dígitos, Nequi, Daviplata, PSE — sin almacenar PAN completo ni CVV), cambio de contraseña y preferencias de notificaciones.
- **Checkout y Ubicación Exacta:** Servicio de pagos desacoplado (`/src/services/paymentService.js`) y mapa Leaflet interactivo con pin arrastrable.
- **Historial de Pedidos (`/mis-pedidos`):** Vista protegida con compras anteriores, estado del envío y mapa de entrega.

### Administrador (`/admin`)
- **Dashboard con KPIs:** Ventas totales, pedidos del mes, productos activos, alertas de stock bajo y gráfico de ingresos recientes (100% desde Supabase).
- **Gestión de Prendas (CRUD):** Creación y edición de productos, stock por talla, colores, etiquetas (`tags`), estado activo/oculto y carga de múltiples imágenes en Supabase Storage (`product-images`).
- **Control de Pedidos:** Listado de órdenes en tiempo real, visualización del pin de entrega en el mapa y actualización de estado (`Pendiente`, `En preparación`, `Enviado`, `Entregado`).
- **CMS de Apariencia / Contenido (`?tab=appearance`):** Editor en vivo con vista previa para modificar el **Banner Principal (Hero)** (visibilidad, textos, botones, bloques de confianza, foto en Supabase Storage `store-assets`, tarjeta flotante y colores), **Identidad de Marca** (nombre, logo, barra de anuncio superior, descripción y redes del Footer) y **Gestor de Categorías** (crear, renombrar, reordenar y activar/desactivar).
- **Pagos y Cupones (`?tab=settings`):** Activación/desactivación global de métodos de pago (`store_settings`), monto de envío gratis, WhatsApp de soporte y gestión real de cupones (`coupons`).

---

## Instalación y Configuración

### 1. Clonar e instalar dependencias

```bash
git clone https://github.com/ecy4/tienda-de-ropa.git
cd tienda-de-ropa
npm install
```

### 2. Configurar variables de entorno

Copia el archivo de ejemplo y completa tus credenciales de Supabase y pasarela de pago (nunca subas `.env` al repositorio):

```bash
cp .env.example .env
```

Variables requeridas en `.env`:

| Variable | Descripción |
| :--- | :--- |
| `VITE_SUPABASE_URL` | URL de tu proyecto en Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clave pública `anon` de Supabase |
| `VITE_PAYMENT_PROVIDER` | Proveedor de pagos (`mock`, `wompi`, `mercadopago`, `stripe`) |
| `VITE_PAYMENT_PUBLIC_KEY` | Llave pública de la pasarela de pago |

### 3. Configurar Base de Datos y Storage en Supabase

1. Abre el **SQL Editor** en tu proyecto de Supabase.
2. Si es una base de datos nueva, ejecuta [`supabase/schema.sql`](supabase/schema.sql). Si ya tienes tablas previas, ejecuta [`supabase/migration_update.sql`](supabase/migration_update.sql) (100% idempotente, sin pérdida de datos).
3. Esto creará/actualizará las tablas (`profiles`, `products` con `tags`, `orders`, `order_items`, `product_reviews`, `user_addresses`, `user_payment_methods`), triggers, la función RPC `create_order`, las políticas **RLS** y el bucket `product-images`.
4. Para promover un usuario a administrador, actualiza su rol directamente desde el SQL Editor de Supabase:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'tu-correo@ejemplo.com';
```

---

## Scripts Disponibles

| Script | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo de Vite |
| `npm run build` | Compila la aplicación para producción en `dist/` |
| `npm run preview` | Previsualiza el build de producción localmente |
| `npm run lint` | Ejecuta el linter (`oxlint`) sobre el código fuente |
