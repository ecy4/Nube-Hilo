import { CheckCircle2, CreditCard, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { createOrder } from '../services/orderService';
import { getPaymentConfig, initiatePayment } from '../services/paymentService';
import { formatPrice } from '../utils/formatters';
import { getFriendlyErrorMessage } from '../utils/security';

const CITY_COORDS = {
  Bogotá: [4.711, -74.0721],
  Medellín: [6.2442, -75.5812],
  Cali: [3.4516, -76.532],
  Barranquilla: [10.9685, -74.7813],
  Cartagena: [10.391, -75.4794],
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, profile } = useAuth();
  const { items, subtotal, shippingCost, total, clearCart } = useCart();
  const paymentConfig = getPaymentConfig();

  const [form, setForm] = useState({
    customerName: profile?.full_name || '',
    customerEmail: user?.email || '',
    country: 'Colombia',
    department: 'Cundinamarca',
    city: 'Bogotá',
    neighborhood: '',
    addressLine: '',
    addressDetails: '',
    contactPhone: profile?.phone || '',
    latitude: 4.711,
    longitude: -74.0721,
  });

  const [simulatedOutcome, setSimulatedOutcome] = useState('paid');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [paymentMessage, setPaymentMessage] = useState('');

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'city' && CITY_COORDS[value]) {
        next.latitude = CITY_COORDS[value][0];
        next.longitude = CITY_COORDS[value][1];
      }
      return next;
    });
  }

  function handleMapChange(lat, lng) {
    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!isAuthenticated) {
      setError('Debes iniciar sesión para confirmar tu pedido.');
      return;
    }

    if (items.length === 0) {
      setError('Tu bolsa está vacía.');
      return;
    }

    if (form.contactPhone.trim().length < 7) {
      setError('Ingresa un número de teléfono de contacto válido.');
      return;
    }

    setSubmitting(true);
    try {
      // Paso 1: Crear orden en servidor (recalcula precios reales y bloquea stock, estado inicial 'pending')
      const order = await createOrder({
        customerName: form.customerName,
        customerEmail: form.customerEmail || user.email,
        shippingAddress: form,
        paymentProvider: paymentConfig.provider,
        paymentReference: `INIT-${Date.now()}`,
        items,
      });

      // Paso 2: Iniciar flujo de pago usando el total verificado por el servidor
      const paymentResult = await initiatePayment({
        orderNumber: order.order_number,
        serverVerifiedAmount: order.total,
        customerEmail: form.customerEmail || user.email,
        customerName: form.customerName,
        simulatedOutcome,
      });

      clearCart();
      setPaymentMessage(paymentResult.message);
      setCompletedOrder(order);
    } catch (err) {
      setError(
        getFriendlyErrorMessage(err, 'No pudimos procesar tu pedido. Verifica tus datos e intenta de nuevo.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (completedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#E5E5E0] bg-white p-8 sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#9CAF88]/25">
            <CheckCircle2 className="h-8 w-8 text-[#2D2D2D]" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold text-[#2D2D2D]">
            ¡Gracias por tu compra!
          </h1>
          <p className="mt-2 text-sm text-[#2D2D2D]/70">
            Tu pedido <strong className="text-[#2D2D2D]">{completedOrder.order_number}</strong> ha
            sido registrado con precios verificados en el servidor.
          </p>
          {paymentMessage && (
            <p className="mt-2 text-xs text-[#2D2D2D]/60">{paymentMessage}</p>
          )}
          <div className="mt-6 rounded-2xl bg-[#FAF9F6] p-4 text-left text-xs text-[#2D2D2D]/80 space-y-1.5">
            <p>
              <strong>Estado del envío:</strong> {completedOrder.status}
            </p>
            <p>
              <strong>Estado del pago en BD:</strong>{' '}
              {completedOrder.payment_status === 'paid' ? 'Pagado' : 'Pendiente de confirmación'}
            </p>
            <p>
              <strong>Dirección:</strong> {completedOrder.address_line}, {completedOrder.neighborhood},{' '}
              {completedOrder.city}
            </p>
            <p>
              <strong>Total verificado:</strong> {formatPrice(completedOrder.total)}
            </p>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/mis-pedidos')}
              className="rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
            >
              Ver mis pedidos
            </button>
            <Link
              to="/"
              className="rounded-full border border-[#E5E5E0] px-6 py-2.5 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
            >
              Seguir explorando
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold text-[#2D2D2D]">Tu bolsa está vacía</h1>
        <p className="mt-2 text-sm text-[#2D2D2D]/65">
          Agrega prendas antes de continuar al checkout.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
        >
          Ir al catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-12">
      <h1 className="text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
        Finalizar Compra
      </h1>
      <p className="mt-1 text-sm text-[#2D2D2D]/65">
        Completa los datos de entrega y confirma tu ubicación exacta en el mapa.
      </p>

      {!isAuthenticated && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4C5B9] bg-[#D4C5B9]/20 p-4">
          <div className="flex items-center gap-3 text-sm text-[#2D2D2D]">
            <Lock className="h-4 w-4 shrink-0" />
            <span>Inicia sesión o crea una cuenta para asociar tu pedido a tu historial.</span>
          </div>
          <Link
            to="/auth?redirect=/checkout"
            className="rounded-full bg-[#2D2D2D] px-4 py-2 text-xs font-medium text-[#FAF9F6]"
          >
            Iniciar sesión
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Columna izquierda: Dirección + Mapa + Pago */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
            <div className="flex items-center gap-2 border-b border-[#E5E5E0] pb-4">
              <MapPin className="h-5 w-5 text-[#9CAF88]" />
              <h2 className="text-base font-semibold text-[#2D2D2D]">
                Datos de Contacto y Ubicación
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Nombre completo
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  name="customerName"
                  value={form.customerName}
                  onChange={handleChange}
                  placeholder="Laura Gómez"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Teléfono de contacto
                </label>
                <input
                  required
                  minLength={7}
                  maxLength={30}
                  name="contactPhone"
                  value={form.contactPhone}
                  onChange={handleChange}
                  placeholder="+57 300 123 4567"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">País</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  name="country"
                  value={form.country}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Departamento
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  name="department"
                  value={form.department}
                  onChange={handleChange}
                  placeholder="Cundinamarca / Antioquia"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">Ciudad</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  name="city"
                  list="ciudades-principales"
                  value={form.city}
                  onChange={handleChange}
                  placeholder="Bogotá"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
                <datalist id="ciudades-principales">
                  {Object.keys(CITY_COORDS).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">Barrio</label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  name="neighborhood"
                  value={form.neighborhood}
                  onChange={handleChange}
                  placeholder="Chapinero Alto / El Poblado"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Dirección exacta (calle / carrera / número)
                </label>
                <input
                  required
                  minLength={4}
                  maxLength={180}
                  name="addressLine"
                  value={form.addressLine}
                  onChange={handleChange}
                  placeholder="Carrera 7 # 64 - 32"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Detalles adicionales (apto, torre, indicaciones de portería)
                </label>
                <input
                  maxLength={250}
                  name="addressDetails"
                  value={form.addressDetails}
                  onChange={handleChange}
                  placeholder="Torre B, Apto 502. Dejar en portería si no estoy."
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>
            </div>

            {/* Mapa interactivo */}
            <div className="mt-6">
              <label className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
                Confirma tu ubicación exacta en el mapa
              </label>
              <LocationMap
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={handleMapChange}
                draggable={true}
              />
            </div>
          </section>

          {/* Pasarela de Pago desacoplada */}
          <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#9CAF88]" />
                <h2 className="text-base font-semibold text-[#2D2D2D]">Método de Pago</h2>
              </div>
              <span className="rounded-full bg-[#FAF9F6] px-3 py-1 text-[11px] font-medium text-[#2D2D2D]/70 border border-[#E5E5E0]">
                Proveedor: {paymentConfig.provider}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all ${
                  simulatedOutcome === 'paid'
                    ? 'border-[#2D2D2D] bg-[#FAF9F6]'
                    : 'border-[#E5E5E0] hover:border-[#D4C5B9]'
                }`}
              >
                <input
                  type="radio"
                  name="simulatedOutcome"
                  value="paid"
                  checked={simulatedOutcome === 'paid'}
                  onChange={(e) => setSimulatedOutcome(e.target.value)}
                  className="mt-1 accent-[#2D2D2D]"
                />
                <div>
                  <p className="text-sm font-medium text-[#2D2D2D]">Pago en línea (Simulado)</p>
                  <p className="text-xs text-[#2D2D2D]/60">
                    Crea la orden verificada y dispara el flujo de pago en línea.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all ${
                  simulatedOutcome === 'pending'
                    ? 'border-[#2D2D2D] bg-[#FAF9F6]'
                    : 'border-[#E5E5E0] hover:border-[#D4C5B9]'
                }`}
              >
                <input
                  type="radio"
                  name="simulatedOutcome"
                  value="pending"
                  checked={simulatedOutcome === 'pending'}
                  onChange={(e) => setSimulatedOutcome(e.target.value)}
                  className="mt-1 accent-[#2D2D2D]"
                />
                <div>
                  <p className="text-sm font-medium text-[#2D2D2D]">Pago Pendiente</p>
                  <p className="text-xs text-[#2D2D2D]/60">
                    Registra el pedido en espera de confirmación de pago.
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Columna derecha: Resumen de orden */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-[#E5E5E0] bg-white p-6">
            <h2 className="text-base font-semibold text-[#2D2D2D]">Resumen del Pedido</h2>

            <ul className="mt-4 divide-y divide-[#E5E5E0]">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-3 py-3">
                  <img
                    src={item.image || 'https://via.placeholder.com/80x100'}
                    alt={item.name}
                    className="h-14 w-12 rounded-lg object-cover bg-[#FAF9F6]"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[#2D2D2D] line-clamp-1">{item.name}</p>
                    <p className="text-xs text-[#2D2D2D]/60">
                      Talla {item.size} {item.color ? `• ${item.color}` : ''} × {item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-[#2D2D2D]">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-[#E5E5E0] pt-4 text-sm">
              <div className="flex justify-between text-[#2D2D2D]/70">
                <span>Subtotal estimado</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#2D2D2D]/70">
                <span>Envío</span>
                <span>{shippingCost === 0 ? 'Gratis' : formatPrice(shippingCost)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E5E0] pt-3 text-base font-semibold text-[#2D2D2D]">
                <span>Total estimado</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isAuthenticated}
              className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3.5 text-sm font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90 disabled:cursor-not-allowed disabled:bg-[#E5E5E0] disabled:text-[#2D2D2D]/45"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? 'Validando y procesando...' : 'Confirmar y Pagar'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
