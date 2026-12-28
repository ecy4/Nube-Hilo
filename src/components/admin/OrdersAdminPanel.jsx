import {
  AlertCircle,
  ArrowDownUp,
  CheckCircle2,
  ClipboardList,
  History,
  MapPin,
  MessageCircle,
  Package,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import LocationMap from '../LocationMap';
import { deleteOrder, updateOrderStatus } from '../../services/orderService';
import {
  formatDate,
  formatPrice,
  getOrderStatusMeta,
  normalizeOrderStatus,
  ORDER_STATUS_LIST,
  ORDER_STATUS_META,
  PAYMENT_STATUS_LABELS,
} from '../../utils/formatters';
import { getFriendlyErrorMessage, sanitizeImageUrl } from '../../utils/security';

const ACTIVE_STATUSES = new Set(['pending', 'preparing', 'shipped']);
const HISTORY_STATUSES = new Set(['delivered', 'cancelled']);

const ACTIVE_FILTER_TABS = [
  { id: 'all', label: 'Todos activos' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'preparing', label: 'En preparación' },
  { id: 'shipped', label: 'En camino' },
];

const HISTORY_FILTER_TABS = [
  { id: 'all', label: 'Todos' },
  { id: 'delivered', label: 'Entregados' },
  { id: 'cancelled', label: 'Cancelados' },
];

const PAYMENT_METHOD_LABELS = {
  wompi: 'Wompi',
  mercadopago: 'Mercado Pago',
  stripe: 'Stripe',
  pse: 'PSE',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
  cards: 'Tarjetas Crédito / Débito',
  cash_on_delivery: 'Contra entrega',
  bank_transfer: 'Transferencia bancaria',
  pending: 'Por confirmar',
  mock: 'Por confirmar',
};

function formatPaymentProviderLabel(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return 'Por confirmar';
  const mapped = PAYMENT_METHOD_LABELS[clean.toLowerCase()];
  return mapped || clean;
}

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

export default function OrdersAdminPanel({ orders, onOrderUpdated, onOrderDeleted }) {
  const [viewMode, setViewMode] = useState('active'); // 'active' | 'history'
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeSortOrder, setActiveSortOrder] = useState('oldest'); // 'oldest' | 'newest'
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Estado del Drawer de preparación
  const [packedItemIds, setPackedItemIds] = useState({});
  const [draftStatus, setDraftStatus] = useState('pending');
  const [draftTracking, setDraftTracking] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Contadores reales por vista y por estado
  const counts = useMemo(() => {
    const map = {
      active: 0,
      history: 0,
      pending: 0,
      preparing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((o) => {
      const k = normalizeOrderStatus(o.status);
      if (map[k] !== undefined) map[k] += 1;
      if (ACTIVE_STATUSES.has(k)) map.active += 1;
      if (HISTORY_STATUSES.has(k)) map.history += 1;
    });
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const allowedSet = viewMode === 'active' ? ACTIVE_STATUSES : HISTORY_STATUSES;

    const list = orders.filter((order) => {
      const normalized = normalizeOrderStatus(order.status);
      if (!allowedSet.has(normalized)) return false;
      if (statusFilter !== 'all' && normalized !== statusFilter) return false;
      if (!q) return true;
      return (
        String(order.order_number || '').toLowerCase().includes(q) ||
        String(order.customer_name || '').toLowerCase().includes(q) ||
        String(order.contact_phone || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const timeA = new Date(a.created_at || 0).getTime();
      const timeB = new Date(b.created_at || 0).getTime();
      if (viewMode === 'active') {
        return activeSortOrder === 'oldest' ? timeA - timeB : timeB - timeA;
      }
      return timeB - timeA;
    });
  }, [orders, viewMode, statusFilter, activeSortOrder, search]);

  function handleSwitchView(nextView) {
    setViewMode(nextView);
    setStatusFilter('all');
    setFeedback({ type: '', text: '' });
  }

  function buildTransitionMessage(orderNumber, prevStatus, nextStatus) {
    const wasActive = ACTIVE_STATUSES.has(prevStatus);
    const isNowHistory = HISTORY_STATUSES.has(nextStatus);
    const nextLabel = getOrderStatusMeta(nextStatus).label;

    if (wasActive && nextStatus === 'delivered') {
      return `Pedido ${orderNumber} movido a Entregados e Historial.`;
    }
    if (wasActive && nextStatus === 'cancelled') {
      return `Pedido ${orderNumber} cancelado y movido a Entregados e Historial.`;
    }
    if (!wasActive && !isNowHistory) {
      return `Pedido ${orderNumber} reactivado ("${nextLabel}") y movido a Por entregar.`;
    }
    return `Pedido ${orderNumber} actualizado a "${nextLabel}".`;
  }

  function openPreparationDrawer(order) {
    setSelectedOrder(order);
    setDraftStatus(normalizeOrderStatus(order.status));
    setDraftTracking(order.tracking_number || '');
    setDraftNotes(order.admin_notes || '');
    setPackedItemIds({});
    setFeedback({ type: '', text: '' });
  }

  async function handleQuickStatusChange(order, nextStatus) {
    const prevStatus = normalizeOrderStatus(order.status);
    if (
      nextStatus === 'cancelled' &&
      prevStatus !== 'cancelled' &&
      !window.confirm(`¿Seguro que deseas cancelar el pedido ${order.order_number}?`)
    ) {
      return;
    }
    setFeedback({ type: '', text: '' });
    try {
      const updated = await updateOrderStatus(order.id, { status: nextStatus });
      onOrderUpdated(updated);
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(updated);
        setDraftStatus(normalizeOrderStatus(updated.status));
      }
      setFeedback({
        type: 'success',
        text: buildTransitionMessage(
          updated.order_number,
          prevStatus,
          normalizeOrderStatus(updated.status)
        ),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos actualizar el estado del pedido.'),
      });
    }
  }

  async function handleSaveDrawerChanges(e) {
    e.preventDefault();
    if (!selectedOrder) return;
    const prevStatus = normalizeOrderStatus(selectedOrder.status);
    if (
      draftStatus === 'cancelled' &&
      prevStatus !== 'cancelled' &&
      !window.confirm(`¿Confirmas cancelar el pedido ${selectedOrder.order_number}?`)
    ) {
      return;
    }

    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const updated = await updateOrderStatus(selectedOrder.id, {
        status: draftStatus,
        trackingNumber: draftTracking,
        adminNotes: draftNotes,
      });
      const updatedStatus = normalizeOrderStatus(updated.status);
      onOrderUpdated(updated);
      setSelectedOrder(updated);
      setFeedback({
        type: 'success',
        text: buildTransitionMessage(updated.order_number, prevStatus, updatedStatus),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No se pudo guardar la actualización del pedido.'),
      });
    } finally {
      setSaving(false);
    }
  }

  function togglePackedItem(itemId) {
    setPackedItemIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }

  async function handleDeleteOrder(order) {
    if (
      !window.confirm(
        `Esta acción eliminará permanentemente el pedido ${order.order_number} y sus ítems. ¿Deseas continuar?`
      )
    ) {
      return;
    }

    setDeletingId(order.id);
    setFeedback({ type: '', text: '' });
    try {
      await deleteOrder(order.id);
      if (onOrderDeleted) {
        onOrderDeleted(order.id);
      }
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(null);
      }
      setFeedback({
        type: 'success',
        text: `Pedido ${order.order_number} eliminado permanentemente.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos eliminar el pedido.'),
      });
    } finally {
      setDeletingId(null);
    }
  }

  function openCustomerWhatsApp(order) {
    const cleanPhone = String(order.contact_phone || '').replace(/\D/g, '');
    const phoneWithCode = cleanPhone.startsWith('57') ? cleanPhone : `57${cleanPhone}`;
    const msg = `Hola ${order.customer_name}, te escribimos de Nube & Hilo respecto a tu pedido ${order.order_number}.`;
    window.open(
      `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  const subTabs = viewMode === 'active' ? ACTIVE_FILTER_TABS : HISTORY_FILTER_TABS;

  return (
    <div className="mt-8 space-y-5">
      {/* 2 vistas principales: Por entregar vs Entregados e Historial */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-2 rounded-2xl border border-[#E5E5E0] bg-white p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => handleSwitchView('active')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
              viewMode === 'active'
                ? 'bg-[#2D2D2D] text-[#FAF9F6] shadow-xs'
                : 'text-[#2D2D2D]/75 hover:text-[#2D2D2D]'
            }`}
          >
            <Truck className="h-3.5 w-3.5 shrink-0" />
            <span>Por entregar</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                viewMode === 'active'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#FAF9F6] text-[#2D2D2D]/70'
              }`}
            >
              {counts.active}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchView('history')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
              viewMode === 'history'
                ? 'bg-[#2D2D2D] text-[#FAF9F6] shadow-xs'
                : 'text-[#2D2D2D]/75 hover:text-[#2D2D2D]'
            }`}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Entregados e Historial</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                viewMode === 'history'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#FAF9F6] text-[#2D2D2D]/70'
              }`}
            >
              {counts.history}
            </span>
          </button>
        </div>

        {/* Buscador + orden (en vista activa) */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {viewMode === 'active' && (
            <button
              type="button"
              onClick={() =>
                setActiveSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))
              }
              title="Cambiar orden de pedidos activos"
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3.5 py-2 text-xs font-medium text-[#2D2D2D]/80 transition-colors hover:border-[#2D2D2D] hover:text-[#2D2D2D]"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-[#9CAF88]" />
              <span>{activeSortOrder === 'oldest' ? 'Más antiguos primero' : 'Más recientes primero'}</span>
            </button>
          )}

          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D2D2D]/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pedido, cliente o teléfono..."
              className="min-h-[40px] w-full rounded-full border border-[#E5E5E0] bg-white py-2 pl-10 pr-4 text-xs text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Sub-filtros rápidos según la vista actual */}
      <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 no-scrollbar lg:flex-wrap lg:overflow-visible lg:pb-0">
        {subTabs.map((t) => {
          const active = statusFilter === t.id;
          const badgeCount =
            t.id === 'all'
              ? viewMode === 'active'
                ? counts.active
                : counts.history
              : counts[t.id];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusFilter(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                  : 'border border-[#E5E5E0] bg-white text-[#2D2D2D]/80 hover:border-[#D4C5B9]'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  active ? 'bg-white/20 text-white' : 'bg-[#FAF9F6] text-[#2D2D2D]/70'
                }`}
              >
                {badgeCount}
              </span>
            </button>
          );
        })}
      </div>

      {feedback.text && !selectedOrder && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-[#9CAF88] bg-[#9CAF88]/20 text-[#2D2D2D]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabla responsiva de pedidos */}
      <div className="overflow-x-auto rounded-3xl border border-[#E5E5E0] bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-[#E5E5E0] bg-[#FAF9F6] text-xs uppercase text-[#2D2D2D]/60">
            <tr>
              <th className="px-5 py-3.5">Pedido</th>
              <th className="px-5 py-3.5">Cliente</th>
              <th className="px-5 py-3.5">Prendas</th>
              <th className="px-5 py-3.5">Total / Pago</th>
              <th className="px-5 py-3.5">Estado</th>
              <th className="px-5 py-3.5 text-right">Preparar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E0]">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-xs text-[#2D2D2D]/60">
                  {viewMode === 'active'
                    ? 'No hay pedidos pendientes por entregar con este filtro.'
                    : 'No hay pedidos en el historial con este filtro.'}
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => {
                const statusMeta = getOrderStatusMeta(order.status);
                const itemCount = (order.order_items || []).reduce(
                  (acc, i) => acc + Number(i.quantity || 0),
                  0
                );

                return (
                  <tr key={order.id} className="hover:bg-[#FAF9F6]/50">
                    <td className="px-5 py-4">
                      <p className="font-mono text-xs font-semibold text-[#2D2D2D]">
                        {order.order_number}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#2D2D2D]/55">
                        {formatDate(order.created_at)}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-xs font-medium text-[#2D2D2D]">{order.customer_name}</p>
                      <p className="text-[11px] text-[#2D2D2D]/60">
                        {order.contact_phone} • {order.city}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#2D2D2D]/80">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF9F6] px-2.5 py-0.5 border border-[#E5E5E0]">
                        <Package className="h-3 w-3 text-[#9CAF88]" />
                        {itemCount} {itemCount === 1 ? 'prenda' : 'prendas'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-xs font-semibold text-[#2D2D2D]">
                        {formatPrice(order.total)}
                      </p>
                      <p className="text-[11px] text-[#2D2D2D]/60">
                        {formatPaymentProviderLabel(order.payment_provider)}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <select
                        aria-label={`Estado de ${order.order_number}`}
                        value={statusMeta.key}
                        onChange={(e) => handleQuickStatusChange(order, e.target.value)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium focus:outline-none ${statusMeta.className}`}
                      >
                        {ORDER_STATUS_LIST.map((stKey) => (
                          <option key={stKey} value={stKey}>
                            {ORDER_STATUS_META[stKey].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPreparationDrawer(order)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#2D2D2D] bg-white px-3.5 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:bg-[#2D2D2D] hover:text-[#FAF9F6]"
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          Preparar
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === order.id}
                          onClick={() => handleDeleteOrder(order)}
                          title="Eliminar pedido"
                          aria-label={`Eliminar pedido ${order.order_number}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 bg-white text-red-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Drawer de Preparación de Pedido */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 bg-[#2D2D2D]/35 backdrop-blur-[2px]"
          />

          <aside className="relative z-10 flex h-full w-full flex-col bg-[#FAF9F6] shadow-2xl sm:max-w-xl">
            {/* Header del drawer */}
            <div className="flex items-center justify-between border-b border-[#E5E5E0] bg-white px-6 py-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                  Preparación de Pedido
                </p>
                <h3 className="font-mono text-base font-semibold text-[#2D2D2D]">
                  {selectedOrder.order_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Cerrar detalle"
                className="rounded-full p-2 text-[#2D2D2D]/60 hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Contenido desplazable */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              {feedback.text && (
                <div
                  className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs ${
                    feedback.type === 'success'
                      ? 'border-[#9CAF88] bg-[#9CAF88]/20 text-[#2D2D2D]'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* 1. Lista de empaque (Checklist de prendas) */}
              <section className="rounded-3xl border border-[#E5E5E0] bg-white p-5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]/65">
                  Lista de Empaque ({(selectedOrder.order_items || []).length} ítems)
                </h4>
                <ul className="mt-3 divide-y divide-[#E5E5E0]">
                  {(selectedOrder.order_items || []).map((item) => {
                    const checked = Boolean(packedItemIds[item.id]);
                    return (
                      <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePackedItem(item.id)}
                          aria-label={`Marcar ${item.product_name} como empacado`}
                          className="h-4 w-4 shrink-0 accent-[#2D2D2D]"
                        />
                        <img
                          src={sanitizeImageUrl(
                            item.product_image,
                            'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=120&q=70'
                          )}
                          alt={item.product_name}
                          className="h-14 w-11 shrink-0 rounded-lg object-cover bg-[#FAF9F6]"
                        />
                        <div className={`min-w-0 flex-1 ${checked ? 'opacity-50 line-through' : ''}`}>
                          <p className="truncate text-xs font-semibold text-[#2D2D2D]">
                            {item.product_name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#2D2D2D]/70">
                            Talla: <strong>{item.size}</strong>
                            {item.color ? ` • Color: ${item.color}` : ''} • Cant:{' '}
                            <strong>{item.quantity}</strong>
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-[#2D2D2D]">
                          {formatPrice(item.line_total)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* 2. Cliente, WhatsApp y Mapa Leaflet */}
              <section className="space-y-3 rounded-3xl border border-[#E5E5E0] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]/65">
                    <MapPin className="h-3.5 w-3.5 text-[#9CAF88]" />
                    Datos de Envío
                  </div>
                  <button
                    type="button"
                    onClick={() => openCustomerWhatsApp(selectedOrder)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#9CAF88] bg-[#9CAF88]/20 px-3 py-1 text-xs font-medium text-[#2D2D2D] hover:bg-[#9CAF88]/35"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </button>
                </div>

                <div className="space-y-1 text-xs text-[#2D2D2D]/80">
                  <p>
                    <strong className="text-[#2D2D2D]">Recibe:</strong>{' '}
                    {selectedOrder.customer_name} ({selectedOrder.contact_phone})
                  </p>
                  <p>
                    <strong className="text-[#2D2D2D]">Dirección:</strong>{' '}
                    {selectedOrder.address_line}, {selectedOrder.neighborhood}
                  </p>
                  <p>
                    <strong className="text-[#2D2D2D]">Ciudad:</strong> {selectedOrder.city},{' '}
                    {selectedOrder.department} ({selectedOrder.country})
                  </p>
                  {selectedOrder.address_details && (
                    <p>
                      <strong className="text-[#2D2D2D]">Indicaciones:</strong>{' '}
                      {selectedOrder.address_details}
                    </p>
                  )}
                </div>

                {(() => {
                  const coords = getOrderCoordinates(selectedOrder);
                  if (!coords) return null;
                  return (
                    <LocationMap
                      latitude={coords.lat}
                      longitude={coords.lng}
                      draggable={false}
                      showGoogleMapsLink={true}
                      heightClass="h-56"
                    />
                  );
                })()}
              </section>

              {/* 3. Resumen financiero */}
              <section className="rounded-3xl border border-[#E5E5E0] bg-white p-5 text-xs">
                <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-2.5">
                  <span className="font-semibold uppercase tracking-wider text-[#2D2D2D]/65">
                    Resumen Financiero
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      (PAYMENT_STATUS_LABELS[selectedOrder.payment_status] ||
                        PAYMENT_STATUS_LABELS.pending).className
                    }`}
                  >
                    {
                      (PAYMENT_STATUS_LABELS[selectedOrder.payment_status] ||
                        PAYMENT_STATUS_LABELS.pending).label
                    }
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  <div className="flex justify-between text-[#2D2D2D]/70">
                    <span>Método elegido</span>
                    <span className="font-medium text-[#2D2D2D]">
                      {formatPaymentProviderLabel(selectedOrder.payment_provider)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#2D2D2D]/70">
                    <span>Subtotal</span>
                    <span>{formatPrice(selectedOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#2D2D2D]/70">
                    <span>Envío</span>
                    <span>
                      {Number(selectedOrder.shipping_cost) === 0
                        ? 'Gratis'
                        : formatPrice(selectedOrder.shipping_cost)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E5E5E0] pt-2 text-sm font-semibold text-[#2D2D2D]">
                    <span>Total</span>
                    <span>{formatPrice(selectedOrder.total)}</span>
                  </div>
                </div>
              </section>

              {/* 4. Control de estado, guía y nota interna */}
              <form
                onSubmit={handleSaveDrawerChanges}
                className="space-y-4 rounded-3xl border border-[#E5E5E0] bg-white p-5"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]/65">
                  <Truck className="h-3.5 w-3.5 text-[#9CAF88]" />
                  Estado y Despacho
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {ORDER_STATUS_LIST.map((stKey) => {
                    const meta = ORDER_STATUS_META[stKey];
                    const active = draftStatus === stKey;
                    return (
                      <button
                        key={stKey}
                        type="button"
                        onClick={() => setDraftStatus(stKey)}
                        className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all ${
                          active
                            ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                            : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/80 hover:border-[#D4C5B9]'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Número de guía / transportadora (visible para el cliente)
                  </label>
                  <input
                    value={draftTracking}
                    onChange={(e) => setDraftTracking(e.target.value)}
                    placeholder="Ej. Servientrega #902837461"
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Nota interna de preparación (solo visible para admin)
                  </label>
                  <textarea
                    rows={2}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Ej. Empacado en bolsa de regalo / confirmado por WhatsApp"
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] w-full rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar actualización del pedido'}
                </button>

                <button
                  type="button"
                  disabled={deletingId === selectedOrder.id}
                  onClick={() => handleDeleteOrder(selectedOrder)}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-5 py-2 text-xs font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingId === selectedOrder.id ? 'Eliminando...' : 'Eliminar pedido'}
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
