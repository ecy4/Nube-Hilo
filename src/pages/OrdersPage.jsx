import { ChevronDown, ChevronUp, MapPin, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import { useAuth } from '../context/AuthContext';
import { getMyOrders } from '../services/orderService';
import {
  formatDate,
  formatPrice,
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_LABELS,
} from '../utils/formatters';

export default function OrdersPage() {
  const { user, profile } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedMapId, setExpandedMapId] = useState(null);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setLoading(false);
      return;
    }
    getMyOrders(user.id)
      .then((data) => {
        if (active) setOrders(data);
      })
      .catch((err) => console.error('Error cargando pedidos:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E0] pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
            Historial de Pedidos
          </h1>
          <p className="mt-1 text-sm text-[#2D2D2D]/65">
            Hola, {profile?.full_name || user?.email}. Aquí puedes consultar el estado de tus
            compras.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-full border border-[#E5E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
        >
          Volver a la tienda
        </Link>
      </div>

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl border border-[#E5E5E0] bg-white" />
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
            const paymentInfo =
              PAYMENT_STATUS_LABELS[order.payment_status] || PAYMENT_STATUS_LABELS.pending;
            const showMap = expandedMapId === order.id;

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-3xl border border-[#E5E5E0] bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E0] bg-[#FAF9F6]/60 px-6 py-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                        Pedido
                      </p>
                      <p className="text-sm font-semibold text-[#2D2D2D]">{order.order_number}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                        Fecha
                      </p>
                      <p className="text-xs text-[#2D2D2D]/80">{formatDate(order.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                        Total pagado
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
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        ORDER_STATUS_STYLES[order.status] || ORDER_STATUS_STYLES.Pendiente
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  <ul className="divide-y divide-[#E5E5E0]">
                    {(order.order_items || []).map((item) => (
                      <li key={item.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                        <img
                          src={item.product_image || 'https://via.placeholder.com/80x100'}
                          alt={item.product_name}
                          className="h-16 w-12 rounded-lg object-cover bg-[#FAF9F6]"
                        />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-[#2D2D2D]">{item.product_name}</p>
                          <p className="text-xs text-[#2D2D2D]/60">
                            Talla {item.size} {item.color ? `• ${item.color}` : ''} • Cant:{' '}
                            {item.quantity}
                          </p>
                        </div>
                        <span className="text-sm font-medium text-[#2D2D2D]">
                          {formatPrice(item.line_total)}
                        </span>
                      </li>
                    ))}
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
                  </div>

                  {showMap && (
                    <div className="mt-4">
                      <LocationMap
                        latitude={order.latitude}
                        longitude={order.longitude}
                        draggable={false}
                        heightClass="h-56"
                        popupText={`${order.address_line}, ${order.city}`}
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
