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
- **Catálogo interactivo:** Grid de prendas con carrusel de imágenes, selector de tallas (`XS`, `S`, `M`, `L`, `XL`), selector de colores, buscador en tiempo real y filtros por categoría y precio.
- **Carrito deslizable (Drawer):** Persistente en `localStorage`, con cálculo de subtotal y costo de envío.
- **Checkout desacoplado:** Servicio de pagos (`/src/services/paymentService.js`) preparado para integrar Wompi, Mercado Pago o Stripe mediante variables de entorno.
- **Ubicación detallada + Mapa interactivo:** Formulario completo de envío con mapa Leaflet y pin arrastrable para confirmar coordenadas exactas (`lat`, `lng`).
- **Autenticación e Historial:** Registro/inicio de sesión con Supabase Auth y vista protegida con historial de compras, estado del envío y mapa de entrega.

### Administrador (`/admin`)
- **Dashboard con KPIs:** Ventas totales, pedidos del mes, productos activos, alertas de stock bajo y gráfico de ingresos recientes.
- **Gestión de Prendas (CRUD):** Creación y edición de productos, stock por talla, colores, estado activo/oculto y carga de múltiples imágenes en Supabase Storage.
- **Control de Pedidos:** Listado de órdenes en tiempo real, visualización del pin de entrega en el mapa y actualización de estado (`Pendiente`, `En preparación`, `Enviado`, `Entregado`).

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
2. Ejecuta el contenido completo de [`supabase/schema.sql`](supabase/schema.sql).
3. Esto creará las tablas (`profiles`, `products`, `orders`, `order_items`), triggers, la función RPC `create_order`, las políticas **RLS** y el bucket público `product-images`.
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
