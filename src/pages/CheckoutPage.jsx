import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { getUserAddresses, getUserPaymentMethods } from '../services/accountService';
import { forwardGeocode } from '../services/geocodingService';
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
  const { items, subtotal, discountAmount, appliedCoupon, shippingCost, total, clearCart } = useCart();
  const { enabledPaymentMethods } = useStoreSettings();
  const paymentConfig = getPaymentConfig();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [savedPayments, setSavedPayments] = useState([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState('');
  const [chosenStoreMethod, setChosenStoreMethod] = useState('');

  const [form, setForm] = useState({
    customerName: profile?.full_name || '',
    customerEmail: user?.email || '',
    country: 'Colombia',
    department: '',
    city: '',
    neighborhood: '',
    addressLine: '',
    addressDetails: '',
    contactPhone: profile?.phone || '',
    latitude: 4.711,
    longitude: -74.0721,
  });

  const [simulatedOutcome, setSimulatedOutcome] = useState('paid');
  const [submitting, setSubmitting] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [paymentMessage, setPaymentMessage] = useState('');

  function applySavedAddress(addr) {
    setSelectedAddressId(addr.id);
    setForm((prev) => ({
      ...prev,
      customerName: addr.recipient_name || prev.customerName,
      contactPhone: addr.phone || prev.contactPhone,
      country: addr.country || 'Colombia',
      department: addr.department || '',
      city: addr.city || '',
      neighborhood: addr.neighborhood || '',
      addressLine: addr.address_line || '',
      addressDetails: addr.details || '',
      latitude: Number(addr.lat) || prev.latitude,
      longitude: Number(addr.lng) || prev.longitude,
    }));
  }

  useEffect(() => {
    if (!user?.id) return undefined;
    let active = true;
    Promise.all([getUserAddresses(user.id), getUserPaymentMethods(user.id)])
      .then(([addrList, payList]) => {
        if (!active) return;
        setSavedAddresses(addrList);
        setSavedPayments(payList);
        const defAddr = addrList.find((a) => a.is_default) || addrList[0];
        if (defAddr) {
          applySavedAddress(defAddr);
        }
        const defPay = payList.find((p) => p.is_default) || payList[0];
        if (defPay) {
          setSelectedPaymentId(defPay.id);
        }
      })
      .catch(() => {
        // Si las tablas aún no se migran, el usuario puede llenar el formulario manual
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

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

  const handleCheckoutAddressResolved = useCallback((resolved) => {
    setGeoNotice('');
    setForm((prev) => ({
      ...prev,
      country: resolved.country || prev.country,
      department: resolved.department || prev.department,
      city: resolved.city || prev.city,
      neighborhood: resolved.neighborhood || prev.neighborhood,
      addressLine: resolved.addressLine || prev.addressLine,
    }));
  }, []);

  async function handleLocateCheckoutAddress() {
    setGeoNotice('');
    setSearchingAddress(true);
    try {
      const result = await forwardGeocode({
        addressLine: form.addressLine,
        neighborhood: form.neighborhood,
        city: form.city,
        department: form.department,
        country: form.country,
      });
      if (!result) {
        setGeoNotice(
          'No encontramos esa dirección exacta en el mapa. Agrega la ciudad o mueve el pin manualmente.'
        );
        return;
      }
      setForm((prev) => ({ ...prev, latitude: result.lat, longitude: result.lng }));
    } catch (err) {
      setGeoNotice(err.message || 'No pudimos ubicar la dirección en el mapa.');
    } finally {
      setSearchingAddress(false);
    }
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
      const activeGatewayId =
        chosenStoreMethod || enabledPaymentMethods[0]?.id || paymentConfig.provider;
      const order = await createOrder({
        customerName: form.customerName,
        customerEmail: form.customerEmail || user.email,
        shippingAddress: form,
        paymentProvider: activeGatewayId,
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
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E5E0] pb-4">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#9CAF88]" />
                <h2 className="text-base font-semibold text-[#2D2D2D]">
                  Datos de Contacto y Ubicación
                </h2>
              </div>
              {isAuthenticated && (
                <Link
                  to="/cuenta?section=direcciones"
                  className="text-xs font-medium text-[#2D2D2D]/65 underline underline-offset-4 hover:text-[#2D2D2D]"
                >
                  Gestionar direcciones
                </Link>
              )}
            </div>

            {/* Selector rápido de direcciones guardadas */}
            {savedAddresses.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-[#2D2D2D]/70">
                  Elegir dirección guardada en 1 clic:
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {savedAddresses.map((addr) => {
                    const active = selectedAddressId === addr.id;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className={`rounded-2xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[#2D2D2D] bg-[#FAF9F6]'
                            : 'border-[#E5E5E0] bg-white hover:border-[#D4C5B9]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#2D2D2D]">
                            {addr.label}
                          </span>
                          {addr.is_default && (
                            <span className="rounded-full bg-[#9CAF88]/25 px-2 py-0.5 text-[10px] font-medium text-[#2D2D2D]">
                              Predeterminada
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs text-[#2D2D2D]/70">
                          {addr.address_line}, {addr.city}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-[#2D2D2D]/75">
                    Dirección exacta (calle / carrera / número)
                  </label>
                  <button
                    type="button"
                    disabled={searchingAddress}
                    onClick={handleLocateCheckoutAddress}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2D2D2D] underline underline-offset-4 hover:text-[#9CAF88] disabled:opacity-50"
                  >
                    {searchingAddress ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Buscando...
                      </>
                    ) : (
                      <>
                        <Search className="h-3 w-3" />
                        Ubicar dirección en el mapa
                      </>
                    )}
                  </button>
                </div>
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
            <div className="mt-6 space-y-2">
              <label className="block text-xs font-medium text-[#2D2D2D]/75">
                Confirma tu ubicación exacta en el mapa
              </label>
              {geoNotice && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{geoNotice}</span>
                </div>
              )}
              <LocationMap
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={handleMapChange}
                onAddressResolved={handleCheckoutAddressResolved}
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

            {savedPayments.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium text-[#2D2D2D]/70">
                  Tus métodos guardados:
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {savedPayments.map((pm) => {
                    const active = selectedPaymentId === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setSelectedPaymentId(pm.id)}
                        className={`rounded-2xl border p-3 text-left text-xs transition-all ${
                          active
                            ? 'border-[#2D2D2D] bg-[#FAF9F6]'
                            : 'border-[#E5E5E0] hover:border-[#D4C5B9]'
                        }`}
                      >
                        <p className="font-semibold text-[#2D2D2D]">{pm.label}</p>
                        <p className="mt-0.5 text-[11px] uppercase text-[#2D2D2D]/60">
                          {pm.type === 'card'
                            ? `${pm.brand || 'Tarjeta'} •••• ${pm.last4}`
                            : `${pm.type.toUpperCase()} • ${pm.phone_account}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Métodos de pago habilitados desde Panel Admin */}
            {enabledPaymentMethods.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-[#2D2D2D]/70">
                  Elige tu medio de pago disponible:
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {enabledPaymentMethods.map((method, idx) => {
                    const isSelected = chosenStoreMethod
                      ? chosenStoreMethod === method.id
                      : idx === 0;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setChosenStoreMethod(method.id)}
                        className={`rounded-2xl border p-3.5 text-left transition-all ${
                          isSelected
                            ? 'border-[#2D2D2D] bg-[#FAF9F6]'
                            : 'border-[#E5E5E0] bg-white hover:border-[#D4C5B9]'
                        }`}
                      >
                        <p className="text-sm font-medium text-[#2D2D2D]">{method.label}</p>
                        <p className="mt-0.5 text-xs text-[#2D2D2D]/60">{method.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#6A8354]">
                  <span>Cupón ({appliedCoupon?.code})</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}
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
