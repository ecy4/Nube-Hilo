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

export const ORDER_STATUS_STYLES = {
  Pendiente: 'bg-[#D4C5B9]/30 text-[#2D2D2D] border-[#D4C5B9]',
  'En preparación': 'bg-amber-50 text-amber-800 border-amber-200',
  Enviado: 'bg-sky-50 text-sky-800 border-sky-200',
  Entregado: 'bg-[#9CAF88]/25 text-[#2D2D2D] border-[#9CAF88]',
  Cancelado: 'bg-red-50 text-red-700 border-red-200',
};

export const PAYMENT_STATUS_LABELS = {
  pending: { label: 'Pago pendiente', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  paid: { label: 'Pagado', className: 'bg-[#9CAF88]/25 text-[#2D2D2D] border-[#9CAF88]' },
  failed: { label: 'Pago fallido', className: 'bg-red-50 text-red-700 border-red-200' },
};
