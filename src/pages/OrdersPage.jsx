import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { cancelMyOrder, getMyOrders } from '../services/orderService';
import {
  formatDate,
  formatPrice,
  getOrderStatusMeta,
  PAYMENT_STATUS_LABELS,
} from '../utils/formatters';
import { getFriendlyErrorMessage, sanitizeImageUrl } from '../utils/security';

const PROGRESS_STEPS = [
  { key: 'pending', label: 'Pendiente' },
  { key: 'preparing', label: 'En preparación' },
  { key: 'shipped', label: 'En camino' },
  { key: 'delivered', label: 'Entregado' },
];

function getOrderCoordinates(order) {
  const rawLat =
    order?.latitude ??
    order?.shipping_lat ??
    order?.shipping_address?.lat ??
    order?.shipping_address?.latitude;
  const rawLng =
    order?.longitude ??
    order?.shipping_lng ??
    order?.shipping_address?.lng ??
    order?.shipping_address?.longitude;

  if (
    rawLat === null ||
    rawLat === undefined ||
    rawLat === '' ||
    rawLng === null ||
    rawLng === undefined ||
    rawLng === ''
  ) {
    return null;
  }

  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export default function OrdersPage() {
  const { user, profile } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(Boolean(user?.id));
  const [error, setError] = useState('');
  const [expandedMapId, setExpandedMapId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  async function handleCancelOrder(order) {
    if (!window.confirm('¿Seguro que deseas cancelar este pedido?')) return;
    setError('');
    setCancellingId(order.id);
    try {
      const updated = await cancelMyOrder(order.id);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, ...(updated || {}), status: 'cancelled' } : o
        )
      );
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          'No pudimos cancelar el pedido. Solo se pueden cancelar pedidos en estado Pendiente.'
        )
      );
    } finally {
      setCancellingId(null);
    }
  }

  useEffect(() => {
    if (!user?.id) return undefined;
    let active = true;

    getMyOrders(user.id)
      .then((data) => {
        if (active) {
          setOrders(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(getFriendlyErrorMessage(err, 'No pudimos cargar tu historial de pedidos.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Suscripción en tiempo real a cambios de estado del pedido
    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel(`orders-user-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'orders',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            if (!active || !payload.new) return;
            setOrders((prev) =>
              prev.map((o) => (o.id === payload.new.id ? { ...o, ...payload.new } : o))
            );
          }
        )
        .subscribe();
    }

    return () => {
      active = false;
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [user?.id]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E0] pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
            Historial de Pedidos
          </h1>
          <p className="mt-1 text-sm text-[#2D2D2D]/65">
            Hola, {profile?.full_name || user?.email}. Aquí puedes hacer seguimiento en tiempo real
            a tus compras.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-full border border-[#E5E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
        >
          Volver a la tienda
        </Link>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-3xl border border-[#E5E5E0] bg-white"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-[#E5E5E0] bg-white py-16 text-center">
          <Package className="mx-auto h-10 w-10 text-[#2D2D2D]/30" />
          <p className="mt-4 text-base font-medium text-[#2D2D2D]">
            Aún no tienes pedidos registrados
          </p>
          <p className="mt-1 text-xs text-[#2D2D2D]/60">
            Cuando realices tu primera compra aparecerá aquí con seguimiento en mapa.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
          >
            Explorar colección
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {orders.map((order) => {
            const statusMeta = getOrderStatusMeta(order.status);
            const paymentInfo =
              PAYMENT_STATUS_LABELS[order.payment_status] || PAYMENT_STATUS_LABELS.pending;
            const coords = getOrderCoordinates(order);
            const showMap = Boolean(coords) && expandedMapId === order.id;

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-3xl border border-[#E5E5E0] bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E0] bg-[#FAF9F6]/60 px-6 py-4">
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                        Pedido
                      </p>
                      <p className="font-mono text-sm font-semibold text-[#2D2D2D]">
                        {order.order_number}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                        Fecha
                      </p>
                      <p className="text-xs text-[#2D2D2D]/80">{formatDate(order.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                        Total
                      </p>
                      <p className="text-sm font-semibold text-[#2D2D2D]">
                        {formatPrice(order.total)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${paymentInfo.className}`}
                    >
                      {paymentInfo.label}
                    </span>
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                {/* Barra de progreso visual del envío */}
                <div className="border-b border-[#E5E5E0]/70 px-6 py-5">
                  {statusMeta.key === 'cancelled' ? (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                      Este pedido fue <strong>cancelado</strong>. Si tienes dudas, contáctanos por
                      WhatsApp indicando tu número de pedido.
                    </div>
                  ) : (
                    <div>
                      <div className="grid grid-cols-4 gap-2">
                        {PROGRESS_STEPS.map((step, idx) => {
                          const completed = idx <= statusMeta.stepIndex;
                          const isCurrent = idx === statusMeta.stepIndex;
                          return (
                            <div key={step.key} className="flex flex-col items-center text-center">
                              <div className="flex w-full items-center">
                                <div
                                  className={`h-0.5 flex-1 ${
                                    idx === 0
                                      ? 'bg-transparent'
                                      : idx <= statusMeta.stepIndex
                                      ? 'bg-[#9CAF88]'
                                      : 'bg-[#E5E5E0]'
                                  }`}
                                />
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold transition-colors ${
                                    completed
                                      ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                                      : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/40'
                                  }`}
                                >
                                  {completed ? <Check className="h-3 w-3" /> : idx + 1}
                                </span>
                                <div
                                  className={`h-0.5 flex-1 ${
                                    idx === PROGRESS_STEPS.length - 1
                                      ? 'bg-transparent'
                                      : idx < statusMeta.stepIndex
                                      ? 'bg-[#9CAF88]'
                                      : 'bg-[#E5E5E0]'
                                  }`}
                                />
                              </div>
                              <span
                                className={`mt-2 text-[11px] leading-tight ${
                                  isCurrent
                                    ? 'font-semibold text-[#2D2D2D]'
                                    : completed
                                    ? 'text-[#2D2D2D]/75'
                                    : 'text-[#2D2D2D]/40'
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {order.tracking_number && (
                        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-1.5 text-xs text-[#2D2D2D]">
                          <Truck className="h-3.5 w-3.5 text-[#9CAF88]" />
                          <span>
                            Guía de envío: <strong>{order.tracking_number}</strong>
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <ul className="divide-y divide-[#E5E5E0]">
                    {(order.order_items || []).map((item) => {
                      const imgSrc = sanitizeImageUrl(
                        item.product_image,
                        'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=200&q=70'
                      );
                      return (
                        <li
                          key={item.id}
                          className="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
                        >
                          <img
                            src={imgSrc}
                            alt={item.product_name}
                            className="h-16 w-12 rounded-lg object-cover bg-[#FAF9F6]"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-[#2D2D2D]">
                              {item.product_name}
                            </p>
                            <p className="text-xs text-[#2D2D2D]/60">
                              Talla {item.size} {item.color ? `• ${item.color}` : ''} • Cant:{' '}
                              {item.quantity}
                            </p>
                          </div>
                          <span className="text-sm font-medium text-[#2D2D2D]">
                            {formatPrice(item.line_total)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5E0] pt-4">
                    <div className="flex items-start gap-2 text-xs text-[#2D2D2D]/75">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9CAF88]" />
                      <div>
                        <p className="font-medium text-[#2D2D2D]">
                          {order.address_line} — {order.neighborhood}, {order.city} (
                          {order.department})
                        </p>
                        {order.address_details && (
                          <p className="text-[#2D2D2D]/60">{order.address_details}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {statusMeta.key === 'pending' && (
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={() => handleCancelOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {cancellingId === order.id ? 'Cancelando...' : 'Cancelar pedido'}
                        </button>
                      )}

                      {coords && (
                        <button
                          type="button"
                          onClick={() => setExpandedMapId(showMap ? null : order.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] px-3.5 py-1.5 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
                        >
                          {showMap ? (
                            <>
                              Ocultar mapa <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Ver ubicación en mapa <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {showMap && coords && (
                    <div className="mt-4">
                      <LocationMap
                        latitude={coords.lat}
                        longitude={coords.lng}
                        draggable={false}
                        heightClass="h-56"
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
