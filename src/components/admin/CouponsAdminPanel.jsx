import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  deleteCoupon,
  getAllCoupons,
  saveCoupon,
  toggleCouponActive,
} from '../../services/couponService';
import { formatDate, formatPrice } from '../../utils/formatters';
import { getFriendlyErrorMessage } from '../../utils/security';

const EMPTY_COUPON = {
  code: '',
  discount_type: 'percent',
  discount_value: 10,
  min_purchase: 0,
  max_uses: '',
  expires_at: '',
  is_active: true,
};

export default function CouponsAdminPanel() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    let active = true;
    getAllCoupons()
      .then((list) => {
        if (active) setCoupons(list);
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'error',
            text: getFriendlyErrorMessage(err, 'No pudimos cargar los cupones.'),
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function startEdit(coupon) {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code || '',
      discount_type: coupon.discount_type === 'fixed' ? 'fixed' : 'percent',
      discount_value: coupon.discount_value ?? coupon.discount_percent ?? 10,
      min_purchase: coupon.min_purchase ?? coupon.min_subtotal ?? 0,
      max_uses: coupon.max_uses ?? '',
      expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 10) : '',
      is_active: Boolean(coupon.is_active),
    });
    setFeedback({ type: '', text: '' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_COUPON);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const saved = await saveCoupon(form, editingId);
      setCoupons((prev) =>
        editingId ? prev.map((c) => (c.id === editingId ? saved : c)) : [saved, ...prev]
      );
      setEditingId(null);
      setForm(EMPTY_COUPON);
      setFeedback({
        type: 'success',
        text: editingId
          ? `Cupón ${saved.code} actualizado.`
          : `Cupón ${saved.code} creado y activo en Supabase.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos guardar el cupón.'),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(coupon) {
    setFeedback({ type: '', text: '' });
    try {
      const updated = await toggleCouponActive(coupon.id, !coupon.is_active);
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? updated : c)));
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('¿Eliminar este cupón permanentemente?')) return;
    setFeedback({ type: '', text: '' });
    try {
      await deleteCoupon(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  return (
    <div className="mt-8 space-y-6">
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

      {/* Formulario Crear / Editar Cupón */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-[#E5E5E0] bg-white p-6"
      >
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#9CAF88]" />
            <h2 className="text-base font-semibold text-[#2D2D2D]">
              {editingId ? 'Editar Cupón' : 'Crear Cupón o Promoción'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 text-xs text-[#2D2D2D]/60 hover:text-[#2D2D2D]"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar edición
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Código (ej. NUBE10)
            </label>
            <input
              required
              minLength={3}
              maxLength={40}
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="NUBE10"
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm uppercase tracking-wider focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Tipo de descuento
            </label>
            <select
              value={form.discount_type}
              onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value }))}
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
            >
              <option value="percent">Porcentaje (%)</option>
              <option value="fixed">Monto fijo (COP)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              {form.discount_type === 'fixed' ? 'Valor descuento (COP)' : 'Porcentaje (%)'}
            </label>
            <input
              required
              type="number"
              min={1}
              max={form.discount_type === 'percent' ? 90 : 10000000}
              value={form.discount_value}
              onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))}
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Compra mínima (COP)
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={form.min_purchase}
              onChange={(e) => setForm((f) => ({ ...f, min_purchase: e.target.value }))}
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Fecha de vencimiento (opcional)
            </label>
            <input
              type="date"
              value={form.expires_at}
              onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))}
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Límite de usos (opcional)
            </label>
            <input
              type="number"
              min={1}
              value={form.max_uses}
              onChange={(e) => setForm((f) => ({ ...f, max_uses: e.target.value }))}
              placeholder="Ilimitado"
              className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E5E0] pt-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2D2D2D]">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              className="h-4 w-4 accent-[#2D2D2D]"
            />
            Cupón activo
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2D2D2D] px-6 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear cupón'}
          </button>
        </div>
      </form>

      {/* Tabla de cupones */}
      <div className="overflow-x-auto rounded-3xl border border-[#E5E5E0] bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[#E5E5E0] bg-[#FAF9F6] text-xs uppercase text-[#2D2D2D]/60">
            <tr>
              <th className="px-5 py-3.5">Código</th>
              <th className="px-5 py-3.5">Descuento</th>
              <th className="px-5 py-3.5">Compra mín.</th>
              <th className="px-5 py-3.5">Usos</th>
              <th className="px-5 py-3.5">Vencimiento</th>
              <th className="px-5 py-3.5">Estado</th>
              <th className="px-5 py-3.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E0]">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#2D2D2D]/55">
                  Cargando cupones...
                </td>
              </tr>
            ) : coupons.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-xs text-[#2D2D2D]/60">
                  Aún no hay cupones creados. Crea el primero arriba.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const isFixed = c.discount_type === 'fixed';
                const val = c.discount_value ?? c.discount_percent ?? 0;
                const minP = c.min_purchase ?? c.min_subtotal ?? 0;
                return (
                  <tr key={c.id} className="hover:bg-[#FAF9F6]/50">
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#2D2D2D]">
                      {c.code}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-[#2D2D2D]">
                      {isFixed ? formatPrice(val) : `${val}%`}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#2D2D2D]/75">
                      {Number(minP) > 0 ? formatPrice(minP) : 'Sin mínimo'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#2D2D2D]/75">
                      {c.used_count ?? 0}
                      {c.max_uses ? ` / ${c.max_uses}` : ' / ∞'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#2D2D2D]/70">
                      {c.expires_at ? formatDate(c.expires_at) : 'Sin vencimiento'}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(c)}
                        className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                          c.is_active
                            ? 'border-[#9CAF88] bg-[#9CAF88]/20 text-[#2D2D2D]'
                            : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/50'
                        }`}
                      >
                        {c.is_active ? 'Activo' : 'Inactivo'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          title="Editar"
                          className="rounded-lg p-1.5 text-[#2D2D2D]/70 hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          title="Eliminar"
                          className="rounded-lg p-1.5 text-red-500/80 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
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
    </div>
  );
}
