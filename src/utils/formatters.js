export function formatPrice(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatDate(dateString) {
  if (!dateString) return '';
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export const ORDER_STATUS_LIST = [
  'pending',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
];

export const ORDER_STATUS_META = {
  pending: {
    label: 'Pendiente',
    className: 'bg-[#D4C5B9]/30 text-[#2D2D2D] border-[#D4C5B9]',
    stepIndex: 0,
  },
  preparing: {
    label: 'En preparación',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    stepIndex: 1,
  },
  shipped: {
    label: 'En camino',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
    stepIndex: 2,
  },
  delivered: {
    label: 'Entregado',
    className: 'bg-[#9CAF88]/25 text-[#2D2D2D] border-[#9CAF88]',
    stepIndex: 3,
  },
  cancelled: {
    label: 'Cancelado',
    className: 'bg-red-50 text-red-700 border-red-200',
    stepIndex: -1,
  },
};

export function normalizeOrderStatus(rawStatus) {
  const map = {
    pending: 'pending',
    Pendiente: 'pending',
    preparing: 'preparing',
    'En preparación': 'preparing',
    shipped: 'shipped',
    Enviado: 'shipped',
    'En camino': 'shipped',
    delivered: 'delivered',
    Entregado: 'delivered',
    cancelled: 'cancelled',
    Cancelado: 'cancelled',
  };
  return map[rawStatus] || 'pending';
}

export function getOrderStatusMeta(rawStatus) {
  const key = normalizeOrderStatus(rawStatus);
  return { key, ...(ORDER_STATUS_META[key] || ORDER_STATUS_META.pending) };
}

export const ORDER_STATUS_STYLES = {
  pending: ORDER_STATUS_META.pending.className,
  preparing: ORDER_STATUS_META.preparing.className,
  shipped: ORDER_STATUS_META.shipped.className,
  delivered: ORDER_STATUS_META.delivered.className,
  cancelled: ORDER_STATUS_META.cancelled.className,
};

export const PAYMENT_STATUS_LABELS = {
  pending: { label: 'Pago pendiente', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  paid: { label: 'Pagado', className: 'bg-[#9CAF88]/25 text-[#2D2D2D] border-[#9CAF88]' },
  failed: { label: 'Pago fallido', className: 'bg-red-50 text-red-700 border-red-200' },
};
