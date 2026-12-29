import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AddressFormWithMap from '../components/AddressFormWithMap';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { extractColombianPhoneDigits } from '../data/colombiaLocations';
import { getUserAddresses, getUserPaymentMethods } from '../services/accountService';
import { createOrder } from '../services/orderService';
import { getPaymentConfig, initiatePayment } from '../services/paymentService';
import { formatPrice, getOrderStatusMeta } from '../utils/formatters';
import {
  generateSecureReference,
  getFriendlyErrorMessage,
  sanitizeImageUrl,
} from '../utils/security';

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
    recipientName: profile?.full_name || '',
    customerEmail: user?.email || '',
    country: 'Colombia',
    department: '',
    city: '',
    neighborhood: '',
    addressLine: '',
    addressDetails: '',
    phone: extractColombianPhoneDigits(profile?.phone || ''),
    latitude: 4.711,
    longitude: -74.0721,
  });

  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [paymentMessage, setPaymentMessage] = useState('');

  function applySavedAddress(addr) {
    setSelectedAddressId(addr.id);
    setFormErrors({});
    setForm((prev) => ({
      ...prev,
      recipientName: addr.recipient_name || prev.recipientName,
      phone: extractColombianPhoneDigits(addr.phone || prev.phone),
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

    const errs = {};
    if (!form.addressLine?.trim() || form.addressLine.trim().length < 4) {
      errs.addressLine = 'Ingresa tu dirección exacta.';
    }
    if (!form.neighborhood?.trim()) errs.neighborhood = 'Ingresa el barrio.';
    if (!form.city?.trim()) errs.city = 'Ingresa la ciudad.';
    if (!form.department?.trim()) errs.department = 'Ingresa el departamento.';
    if (!form.recipientName?.trim()) errs.recipientName = 'Ingresa el nombre de quien recibe.';
    const phoneDigits = String(form.phone || '').replace(/\D/g, '');
    if (phoneDigits.length !== 10) {
      errs.phone = 'Ingresa un celular colombiano de 10 dígitos.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      setError('Completa los campos obligatorios marcados con *.');
      return;
    }

    setSubmitting(true);
    try {
      // Paso 1: Crear orden real en Supabase (recalcula precios, envío, cupón y bloquea stock, estado 'pending')
      if (paymentConfig.hasUnsafeSecretKey) {
        throw new Error(
          'Error de seguridad: VITE_PAYMENT_PUBLIC_KEY contiene una llave privada. Corrige la configuración antes de procesar pagos.'
        );
      }

      const selectedStoreMethod =
        enabledPaymentMethods.find((m) => m.id === chosenStoreMethod) ||
        enabledPaymentMethods[0] ||
        null;

      if (enabledPaymentMethods.length > 0 && !selectedStoreMethod) {
        throw new Error('Selecciona un método de pago habilitado.');
      }

      const activeGatewayId =
        selectedStoreMethod?.id || paymentConfig.provider || 'pending';
      const paymentMethodLabel =
        selectedStoreMethod?.label ||
        selectedStoreMethod?.id ||
        paymentConfig.provider ||
        'Por confirmar';
      const formattedPhone = `+57 ${phoneDigits}`;
      const order = await createOrder({
        customerName: form.recipientName,
        customerEmail: form.customerEmail || user.email,
        shippingAddress: {
          ...form,
          phone: formattedPhone,
          contactPhone: formattedPhone,
        },
        paymentProvider: paymentMethodLabel,
        paymentReference: generateSecureReference('NH'),
        couponCode: appliedCoupon?.code || null,
        items,
      });

      // Paso 2: Iniciar flujo real de pasarela usando el total verificado por el servidor
      const paymentResult = await initiatePayment({
        orderNumber: order.order_number,
        serverVerifiedAmount: order.total,
        customerEmail: form.customerEmail || user.email,
        customerName: form.recipientName,
        selectedMethod: activeGatewayId,
      });

      clearCart();
      setPaymentMessage(paymentResult.message);
      setCompletedOrder(order);
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          'No pudimos procesar tu pedido. Verifica tus datos e intenta de nuevo.'
        )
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
              <strong>Estado del envío:</strong> {getOrderStatusMeta(completedOrder.status).label}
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

      <form noValidate onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Columna izquierda: Dirección + Mapa + Pago */}
        <div className="space-y-6 lg:col-span-8">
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

            <div className="mt-5">
              <AddressFormWithMap
                value={form}
                onChange={(next) => {
                  setForm(next);
                  setFormErrors({});
                }}
                errors={formErrors}
                showLabelChips={false}
                showDefaultCheckbox={false}
                showActions={false}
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
                {paymentConfig.isGatewayReady
                  ? `Pasarela: ${paymentConfig.provider}`
                  : 'Pasarela pendiente de configurar en .env'}
              </span>
            </div>

            {!paymentConfig.isGatewayReady && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Aún no hay credenciales reales de pasarela en <code>.env</code>{' '}
                  (<code>VITE_PAYMENT_PROVIDER</code> y <code>VITE_PAYMENT_PUBLIC_KEY</code>). Tu
                  pedido se registrará en Supabase en estado <strong>Pendiente</strong> sin simular
                  un cobro aprobado.
                </span>
              </div>
            )}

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
            {enabledPaymentMethods.length > 0 ? (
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
            ) : (
              <p className="mt-4 text-xs text-[#2D2D2D]/60">
                No hay métodos de pago activos configurados en el Panel Admin todavía.
              </p>
            )}
          </section>
        </div>

        {/* Columna derecha: Resumen de orden */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 rounded-3xl border border-[#E5E5E0] bg-white p-6">
            <h2 className="text-base font-semibold text-[#2D2D2D]">Resumen del Pedido</h2>

            <ul className="mt-4 divide-y divide-[#E5E5E0]">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-3 py-3">
                  <img
                    src={sanitizeImageUrl(
                      item.image,
                      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=160&q=70'
                    )}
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
