import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  MapPin,
  Package,
  Palette,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import ProductFormModal from '../components/admin/ProductFormModal';
import StorefrontCmsPanel from '../components/admin/StorefrontCmsPanel';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { createCoupon, deleteCoupon, getAllCoupons } from '../services/couponService';
import { getAllOrders, updateOrderStatus } from '../services/orderService';
import {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
} from '../services/productService';
import { formatDate, formatPrice, ORDER_STATUS_STYLES } from '../utils/formatters';
import { getFriendlyErrorMessage, sanitizeImageUrl } from '../utils/security';

const ORDER_STATUSES = ['Pendiente', 'En preparación', 'Enviado', 'Entregado', 'Cancelado'];

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['overview', 'products', 'orders', 'appearance', 'settings'].includes(tabParam)
    ? tabParam
    : 'overview';

  const { settings, saveStoreSettings } = useStoreSettings();
  const [draftMethods, setDraftMethods] = useState(settings.payment_methods || []);
  const [draftFreeShipping, setDraftFreeShipping] = useState(
    settings.free_shipping_threshold ?? 150000
  );
  const [draftWhatsapp, setDraftWhatsapp] = useState(settings.whatsapp_number || '');
  const [customMethodLabel, setCustomMethodLabel] = useState('');
  const [customMethodDesc, setCustomMethodDesc] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState('');
  const [coupons, setCoupons] = useState([]);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState(10);
  const [newCouponMin, setNewCouponMin] = useState(0);

  useEffect(() => {
    setDraftMethods(settings.payment_methods || []);
    setDraftFreeShipping(settings.free_shipping_threshold ?? 150000);
    setDraftWhatsapp(settings.whatsapp_number || '');
  }, [settings]);

  function setTab(nextTab) {
    if (nextTab === 'overview') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: nextTab });
    }
  }

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');
  const [nowTimestamp] = useState(() => Date.now());

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [selectedOrderForMap, setSelectedOrderForMap] = useState(null);

  async function refreshDashboardData() {
    setActionError('');
    try {
      const [{ data: prodList }, orderList] = await Promise.all([
        getProducts({ includeInactive: true }),
        getAllOrders(),
      ]);
      setProducts(prodList);
      setOrders(orderList);
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(err, 'No pudimos cargar los datos del panel.')
      );
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      getProducts({ includeInactive: true }),
      getAllOrders(),
      getAllCoupons().catch(() => []),
    ])
      .then(([{ data: prodList }, orderList, couponList]) => {
        if (!active) return;
        setProducts(prodList);
        setOrders(orderList);
        setCoupons(couponList);
      })
      .catch((err) => {
        if (active) {
          setActionError(
            getFriendlyErrorMessage(err, 'No pudimos cargar los datos del panel.')
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // KPIs
  const kpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelado');
    const totalSales = validOrders.reduce((acc, o) => acc + Number(o.total || 0), 0);

    const now = new Date(nowTimestamp);
    const monthOrders = validOrders.filter((o) => {
      const d = new Date(o.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;

    const activeProducts = products.filter((p) => p.is_active).length;
    const lowStockProducts = products.filter((p) => (p.total_stock ?? 0) <= 5).length;

    return { totalSales, monthOrders, activeProducts, lowStockProducts };
  }, [orders, products, nowTimestamp]);

  // Datos para gráfico sencillo de ingresos recientes (últimos 7 días)
  const revenueSeries = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowTimestamp);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('es-CO', { weekday: 'short' });
      const total = orders
        .filter((o) => o.status !== 'Cancelado' && o.created_at?.slice(0, 10) === key)
        .reduce((acc, o) => acc + Number(o.total || 0), 0);
      days.push({ key, label, total });
    }
    const max = Math.max(...days.map((d) => d.total), 1);
    return days.map((d) => ({ ...d, heightPct: Math.max((d.total / max) * 100, 6) }));
  }, [orders, nowTimestamp]);

  async function handleSaveProduct(payload, id) {
    if (id) {
      await updateProduct(id, payload);
    } else {
      await createProduct(payload);
    }
    await refreshDashboardData();
  }

  async function handleToggleActive(product) {
    setActionError('');
    try {
      await updateProduct(product.id, { is_active: !product.is_active });
      await refreshDashboardData();
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'No se pudo cambiar la visibilidad de la prenda.'));
    }
  }

  async function handleDeleteProduct(id) {
    if (!window.confirm('¿Eliminar esta prenda permanentemente?')) return;
    setActionError('');
    try {
      await deleteProduct(id);
      await refreshDashboardData();
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'No se pudo eliminar la prenda.'));
    }
  }

  async function handleOrderStatusChange(orderId, newStatus) {
    setActionError('');
    try {
      const updated = await updateOrderStatus(orderId, newStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'No se pudo actualizar el estado del pedido.'));
    }
  }

  function handleTogglePaymentMethod(id) {
    setDraftMethods((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
  }

  function handleAddCustomMethod(e) {
    e.preventDefault();
    const label = customMethodLabel.trim();
    if (!label) return;
    const id = label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_');

    if (draftMethods.some((m) => m.id === id)) return;
    setDraftMethods((prev) => [
      ...prev,
      {
        id,
        label,
        enabled: true,
        description: customMethodDesc.trim() || 'Método de pago personalizado',
        custom: true,
      },
    ]);
    setCustomMethodLabel('');
    setCustomMethodDesc('');
  }

  function handleRemoveCustomMethod(id) {
    setDraftMethods((prev) => prev.filter((m) => m.id !== id));
  }

  async function handleSaveGlobalSettings(e) {
    e.preventDefault();
    setActionError('');
    setSettingsFeedback('');
    setSavingSettings(true);
    try {
      await saveStoreSettings({
        payment_methods: draftMethods,
        free_shipping_threshold: Number(draftFreeShipping) || 0,
        whatsapp_number: draftWhatsapp,
      });
      setSettingsFeedback('Configuración global guardada y aplicada a toda la tienda.');
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(err, 'No pudimos guardar la configuración en Supabase.')
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCreateCoupon(e) {
    e.preventDefault();
    setActionError('');
    try {
      const created = await createCoupon({
        code: newCouponCode,
        discountPercent: newCouponPercent,
        minSubtotal: newCouponMin,
      });
      setCoupons((prev) => [created, ...prev]);
      setNewCouponCode('');
      setNewCouponPercent(10);
      setNewCouponMin(0);
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'No se pudo crear el cupón.'));
    }
  }

  async function handleDeleteCoupon(id) {
    setActionError('');
    try {
      await deleteCoupon(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'No se pudo eliminar el cupón.'));
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E0] pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
            Panel de Administración
          </h1>
          <p className="mt-1 text-sm text-[#2D2D2D]/65">
            Gestiona prendas, inventario en Storage y pedidos en tiempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'overview', label: 'Resumen', icon: BarChart3 },
            { id: 'products', label: 'Prendas', icon: ShoppingBag },
            { id: 'orders', label: 'Pedidos', icon: Package },
            { id: 'appearance', label: 'Apariencia / Contenido', icon: Palette },
            { id: 'settings', label: 'Pagos / Cupones', icon: Settings },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-all ${
                tab === id
                  ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                  : 'border border-[#E5E5E0] bg-white text-[#2D2D2D] hover:border-[#D4C5B9]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="font-medium underline"
          >
            Cerrar
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-[#E5E5E0] bg-white" />
          ))}
        </div>
      ) : (
        <>
          {/* TAB: RESUMEN */}
          {tab === 'overview' && (
            <div className="mt-8 space-y-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#E5E5E0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs text-[#2D2D2D]/60">
                    <span>Ventas Totales</span>
                    <DollarSign className="h-4 w-4 text-[#9CAF88]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-[#2D2D2D]">
                    {formatPrice(kpis.totalSales)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5E5E0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs text-[#2D2D2D]/60">
                    <span>Pedidos del Mes</span>
                    <Package className="h-4 w-4 text-[#9CAF88]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-[#2D2D2D]">{kpis.monthOrders}</p>
                </div>

                <div className="rounded-2xl border border-[#E5E5E0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs text-[#2D2D2D]/60">
                    <span>Productos Activos</span>
                    <ShoppingBag className="h-4 w-4 text-[#9CAF88]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-[#2D2D2D]">
                    {kpis.activeProducts}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5E5E0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs text-[#2D2D2D]/60">
                    <span>Stock Bajo (&le; 5)</span>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-[#2D2D2D]">
                    {kpis.lowStockProducts}
                  </p>
                </div>
              </div>

              {/* Gráfico de ingresos recientes */}
              <div className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-[#2D2D2D]">
                      Ingresos de los últimos 7 días
                    </h2>
                    <p className="text-xs text-[#2D2D2D]/60">
                      Resumen diario de pedidos confirmados (excluyendo cancelados).
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex h-48 items-end justify-between gap-3">
                  {revenueSeries.map((day) => (
                    <div key={day.key} className="group flex flex-1 flex-col items-center gap-2">
                      <span className="text-[10px] font-medium text-[#2D2D2D]/60 opacity-0 transition-opacity group-hover:opacity-100">
                        {formatPrice(day.total)}
                      </span>
                      <div className="flex h-36 w-full max-w-[48px] items-end rounded-t-xl bg-[#FAF9F6] p-1">
                        <div
                          className="w-full rounded-lg bg-[#9CAF88] transition-all duration-300 group-hover:bg-[#2D2D2D]"
                          style={{ height: `${day.heightPct}%` }}
                        />
                      </div>
                      <span className="text-xs capitalize text-[#2D2D2D]/70">{day.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: PRENDAS */}
          {tab === 'products' && (
            <div className="mt-8">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#2D2D2D]">
                  Catálogo ({products.length} prendas)
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#2D2D2D] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
                >
                  <Plus className="h-4 w-4" />
                  Nueva Prenda
                </button>
              </div>

              <div className="overflow-x-auto rounded-3xl border border-[#E5E5E0] bg-white">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-[#E5E5E0] bg-[#FAF9F6] text-xs uppercase text-[#2D2D2D]/60">
                    <tr>
                      <th className="px-5 py-3.5">Prenda</th>
                      <th className="px-5 py-3.5">Categoría</th>
                      <th className="px-5 py-3.5">Precio</th>
                      <th className="px-5 py-3.5">Stock total</th>
                      <th className="px-5 py-3.5">Estado</th>
                      <th className="px-5 py-3.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0]">
                    {products.map((product) => (
                      <tr key={product.id} className="hover:bg-[#FAF9F6]/50">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={sanitizeImageUrl(
                                product.images?.[0],
                                'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=160&q=70'
                              )}
                              alt={product.name}
                              className="h-12 w-10 rounded-lg object-cover bg-[#FAF9F6]"
                            />
                            <span className="font-medium text-[#2D2D2D]">{product.name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#2D2D2D]/75">{product.category}</td>
                        <td className="px-5 py-3.5 font-medium text-[#2D2D2D]">
                          {formatPrice(product.price)}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-medium ${
                              (product.total_stock ?? 0) <= 5
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-[#9CAF88]/20 text-[#2D2D2D]'
                            }`}
                          >
                            {product.total_stock ?? 0} uds
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {product.is_active ? (
                            <span className="text-[#2D2D2D]">Visible</span>
                          ) : (
                            <span className="text-[#2D2D2D]/45">Oculto</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(product);
                                setModalOpen(true);
                              }}
                              title="Editar"
                              className="rounded-lg p-1.5 text-[#2D2D2D]/70 hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(product)}
                              title={product.is_active ? 'Ocultar' : 'Activar'}
                              className="rounded-lg p-1.5 text-[#2D2D2D]/70 hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
                            >
                              {product.is_active ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(product.id)}
                              title="Eliminar"
                              className="rounded-lg p-1.5 text-red-500/80 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: PEDIDOS */}
          {tab === 'orders' && (
            <div className="mt-8 space-y-6">
              <div className="overflow-x-auto rounded-3xl border border-[#E5E5E0] bg-white">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-[#E5E5E0] bg-[#FAF9F6] text-xs uppercase text-[#2D2D2D]/60">
                    <tr>
                      <th className="px-5 py-3.5">Pedido</th>
                      <th className="px-5 py-3.5">Cliente</th>
                      <th className="px-5 py-3.5">Dirección</th>
                      <th className="px-5 py-3.5">Total</th>
                      <th className="px-5 py-3.5">Estado</th>
                      <th className="px-5 py-3.5 text-right">Mapa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0]">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-12 text-center text-xs text-[#2D2D2D]/60">
                          No hay pedidos registrados todavía.
                        </td>
                      </tr>
                    ) : (
                      orders.map((order) => (
                        <tr key={order.id} className="hover:bg-[#FAF9F6]/50">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-[#2D2D2D]">{order.order_number}</p>
                            <p className="text-[11px] text-[#2D2D2D]/55">
                              {formatDate(order.created_at)}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-medium text-[#2D2D2D]">{order.customer_name}</p>
                            <p className="text-xs text-[#2D2D2D]/60">{order.contact_phone}</p>
                          </td>
                          <td className="px-5 py-4 text-xs text-[#2D2D2D]/80">
                            <p>{order.address_line}</p>
                            <p className="text-[#2D2D2D]/55">
                              {order.neighborhood}, {order.city}
                            </p>
                          </td>
                          <td className="px-5 py-4 font-semibold text-[#2D2D2D]">
                            {formatPrice(order.total)}
                          </td>
                          <td className="px-5 py-4">
                            <select
                              value={order.status}
                              onChange={(e) => handleOrderStatusChange(order.id, e.target.value)}
                              className={`rounded-full border px-3 py-1 text-xs font-medium focus:outline-none ${
                                ORDER_STATUS_STYLES[order.status] || ORDER_STATUS_STYLES.Pendiente
                              }`}
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOrderForMap(
                                  selectedOrderForMap?.id === order.id ? null : order
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E0] px-3 py-1 text-xs font-medium text-[#2D2D2D] hover:border-[#2D2D2D]"
                            >
                              <MapPin className="h-3.5 w-3.5 text-[#9CAF88]" />
                              Ver pin
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {selectedOrderForMap && (
                <div className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-[#2D2D2D]">
                        Ubicación del pedido {selectedOrderForMap.order_number}
                      </h3>
                      <p className="text-xs text-[#2D2D2D]/65">
                        {selectedOrderForMap.address_line} ({selectedOrderForMap.address_details || 'Sin detalles adicionales'})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderForMap(null)}
                      className="text-xs text-[#2D2D2D]/60 hover:text-[#2D2D2D]"
                    >
                      Cerrar
                    </button>
                  </div>
                  <LocationMap
                    latitude={selectedOrderForMap.latitude}
                    longitude={selectedOrderForMap.longitude}
                    draggable={false}
                    heightClass="h-72"
                    popupText={`${selectedOrderForMap.customer_name} — ${selectedOrderForMap.address_line}`}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB: APARIENCIA / CONTENIDO (CMS) */}
          {tab === 'appearance' && <StorefrontCmsPanel />}

          {/* TAB: CONFIGURACIÓN / PAGOS */}
          {tab === 'settings' && (
            <div className="mt-8 space-y-6">
              {settingsFeedback && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#9CAF88] bg-[#9CAF88]/20 px-4 py-3 text-xs text-[#2D2D2D]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{settingsFeedback}</span>
                </div>
              )}

              <form onSubmit={handleSaveGlobalSettings} className="space-y-6">
                {/* Métodos de pago activos */}
                <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
                  <div className="flex items-center gap-2 border-b border-[#E5E5E0] pb-4">
                    <CreditCard className="h-5 w-5 text-[#9CAF88]" />
                    <div>
                      <h2 className="text-base font-semibold text-[#2D2D2D]">
                        Métodos de Pago Globales
                      </h2>
                      <p className="text-xs text-[#2D2D2D]/60">
                        Activa o desactiva qué opciones aparecen en el Checkout, el Footer y la
                        Página de Producto.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {draftMethods.map((method) => (
                      <div
                        key={method.id}
                        className={`flex items-start justify-between gap-3 rounded-2xl border p-4 transition-all ${
                          method.enabled
                            ? 'border-[#2D2D2D] bg-[#FAF9F6]'
                            : 'border-[#E5E5E0] bg-white opacity-75'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#2D2D2D]">{method.label}</p>
                          <p className="mt-0.5 text-xs text-[#2D2D2D]/60">{method.description}</p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={method.enabled}
                            onClick={() => handleTogglePaymentMethod(method.id)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                              method.enabled ? 'bg-[#9CAF88]' : 'bg-[#E5E5E0]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                                method.enabled ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          {method.custom && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomMethod(method.id)}
                              title="Eliminar método personalizado"
                              className="text-[#2D2D2D]/40 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Ajustes generales */}
                <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
                  <h2 className="text-base font-semibold text-[#2D2D2D]">
                    Ajustes Generales de Tienda
                  </h2>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Monto mínimo para envío gratis (COP)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={draftFreeShipping}
                        onChange={(e) => setDraftFreeShipping(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Número WhatsApp de soporte (ej. 573001234567)
                      </label>
                      <input
                        type="text"
                        value={draftWhatsapp}
                        onChange={(e) => setDraftWhatsapp(e.target.value)}
                        placeholder="573001234567"
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="min-h-[44px] rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90 disabled:opacity-50"
                    >
                      {savingSettings ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                  </div>
                </section>
              </form>

              {/* Agregar método personalizado */}
              <form
                onSubmit={handleAddCustomMethod}
                className="rounded-3xl border border-[#E5E5E0] bg-white p-6"
              >
                <h3 className="text-sm font-semibold text-[#2D2D2D]">
                  Agregar método de pago personalizado
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    value={customMethodLabel}
                    onChange={(e) => setCustomMethodLabel(e.target.value)}
                    placeholder="Nombre (ej. Addi / Sistecrédito)"
                    className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                  <input
                    value={customMethodDesc}
                    onChange={(e) => setCustomMethodDesc(e.target.value)}
                    placeholder="Descripción breve"
                    className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#2D2D2D] bg-white px-4 text-xs font-medium text-[#2D2D2D] hover:bg-[#2D2D2D] hover:text-[#FAF9F6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Añadir a la lista
                  </button>
                </div>
              </form>

              {/* Gestión real de cupones en Supabase */}
              <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
                <h3 className="text-sm font-semibold text-[#2D2D2D]">
                  Cupones de descuento (Supabase)
                </h3>
                <form
                  onSubmit={handleCreateCoupon}
                  className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4"
                >
                  <input
                    required
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value)}
                    placeholder="Código de cupón"
                    className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs uppercase focus:border-[#2D2D2D] focus:outline-none"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    max={90}
                    value={newCouponPercent}
                    onChange={(e) => setNewCouponPercent(e.target.value)}
                    placeholder="% Descuento"
                    className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(e.target.value)}
                    placeholder="Compra mínima COP"
                    className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#2D2D2D] px-4 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Crear cupón
                  </button>
                </form>

                {coupons.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {coupons.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#2D2D2D]"
                      >
                        <strong>{c.code}</strong> (-{c.discount_percent}%)
                        {Number(c.min_subtotal) > 0 && ` • mín ${formatPrice(c.min_subtotal)}`}
                        <button
                          type="button"
                          onClick={() => handleDeleteCoupon(c.id)}
                          className="text-[#2D2D2D]/45 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <ProductFormModal
          product={editingProduct}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveProduct}
        />
      )}
    </div>
  );
}
