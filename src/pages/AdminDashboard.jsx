import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import ProductFormModal from '../components/admin/ProductFormModal';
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
  const tab = ['overview', 'products', 'orders'].includes(tabParam) ? tabParam : 'overview';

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
    Promise.all([getProducts({ includeInactive: true }), getAllOrders()])
      .then(([{ data: prodList }, orderList]) => {
        if (!active) return;
        setProducts(prodList);
        setOrders(orderList);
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
