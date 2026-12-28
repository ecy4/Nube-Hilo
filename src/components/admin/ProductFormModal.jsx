import { Plus, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { AVAILABLE_SIZES } from '../../constants/catalog';
import { useStoreSettings } from '../../context/StoreSettingsContext';
import { uploadProductImages } from '../../services/productService';
import { getFriendlyErrorMessage } from '../../utils/security';

const DEFAULT_STOCK = { XS: 0, S: 5, M: 5, L: 5, XL: 0 };

export default function ProductFormModal({ product, onClose, onSave }) {
  const { activeCategories } = useStoreSettings();
  const isEditing = Boolean(product?.id);

  const [name, setName] = useState(product?.name || '');
  const [description, setDescription] = useState(product?.description || '');
  const [composition, setComposition] = useState(product?.composition || '');
  const [fitNotes, setFitNotes] = useState(product?.fit_notes || '');
  const [careInstructions, setCareInstructions] = useState(product?.care_instructions || '');
  const [category, setCategory] = useState(
    product?.category || activeCategories[0] || 'Camisas'
  );
  const [price, setPrice] = useState(product?.price || 120000);
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  const [stockBySize, setStockBySize] = useState(product?.stock_by_size || DEFAULT_STOCK);
  const [colors, setColors] = useState(
    Array.isArray(product?.colors) && product.colors.length > 0
      ? product.colors
      : [{ name: 'Arena', hex: '#D4C5B9' }]
  );
  const [images, setImages] = useState(product?.images || []);
  const [tags, setTags] = useState(Array.isArray(product?.tags) ? product.tags : []);
  const [newTag, setNewTag] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#9CAF88');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function handleStockChange(size, val) {
    setStockBySize((prev) => ({
      ...prev,
      [size]: Math.max(0, Number(val) || 0),
    }));
  }

  function handleAddColor() {
    if (!newColorName.trim()) return;
    setColors((prev) => [...prev, { name: newColorName.trim(), hex: newColorHex }]);
    setNewColorName('');
  }

  function handleRemoveColor(idx) {
    setColors((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleAddTag() {
    const clean = newTag
      .trim()
      .toLowerCase()
      .replace(/^#/, '');
    if (!clean || tags.includes(clean)) {
      setNewTag('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setNewTag('');
  }

  function handleRemoveTag(tagToRemove) {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  }

  async function handleFileUpload(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    setError('');
    try {
      const urls = await uploadProductImages(files);
      setImages((prev) => [...prev, ...urls]);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'No se pudieron subir las imágenes.'));
    } finally {
      setUploading(false);
    }
  }

  function handleRemoveImage(idx) {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const activeSizes = AVAILABLE_SIZES.filter((sz) => (stockBySize[sz] ?? 0) >= 0);
      await onSave(
        {
          name: name.trim(),
          description: description.trim(),
          composition: composition.trim(),
          fit_notes: fitNotes.trim(),
          care_instructions: careInstructions.trim(),
          category,
          price: Number(price),
          sizes: activeSizes,
          stock_by_size: stockBySize,
          colors,
          tags,
          images,
          is_active: isActive,
        },
        product?.id
      );
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'No se pudo guardar la prenda.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-[#2D2D2D]/40 backdrop-blur-[2px]" />

      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
          <h2 className="text-lg font-semibold text-[#2D2D2D]">
            {isEditing ? 'Editar Prenda' : 'Nueva Prenda'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#2D2D2D]/60 hover:bg-[#FAF9F6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                Nombre de la prenda
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Camisa Lino Orgánico"
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
              >
                {activeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                Precio (COP)
              </label>
              <input
                required
                type="number"
                min={0}
                step={1000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                Descripción
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalles de la prenda..."
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
              />
            </div>
          </div>

          {/* Tela, calce y cuidados (opcionales) */}
          <div className="space-y-3 rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6]/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2D2D2D]/65">
              Tela, Calce y Cuidados (opcional)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Composición / Tela
                </label>
                <input
                  value={composition}
                  onChange={(e) => setComposition(e.target.value)}
                  placeholder="Ej. 100% Algodón"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-white px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Calce / Horma
                </label>
                <input
                  value={fitNotes}
                  onChange={(e) => setFitNotes(e.target.value)}
                  placeholder="Ej. Corte regular"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-white px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                  Cuidados de lavado
                </label>
                <input
                  value={careInstructions}
                  onChange={(e) => setCareInstructions(e.target.value)}
                  placeholder="Ej. Lavar con agua fría, secar a la sombra"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-white px-3.5 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Stock por talla */}
          <div>
            <label className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
              Stock por talla
            </label>
            <div className="grid grid-cols-5 gap-2">
              {AVAILABLE_SIZES.map((sz) => (
                <div key={sz} className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] p-2 text-center">
                  <span className="block text-[11px] font-semibold text-[#2D2D2D]">{sz}</span>
                  <input
                    type="number"
                    min={0}
                    value={stockBySize[sz] ?? 0}
                    onChange={(e) => handleStockChange(sz, e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E5E5E0] bg-white py-1 text-center text-xs focus:border-[#2D2D2D] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Colores disponibles */}
          <div>
            <label className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
              Colores disponibles
            </label>
            <div className="flex flex-wrap gap-2">
              {colors.map((c, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-1 text-xs"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-[#E5E5E0]"
                    style={{ backgroundColor: c.hex }}
                  />
                  {c.name}
                  <button
                    type="button"
                    onClick={() => handleRemoveColor(idx)}
                    className="text-[#2D2D2D]/45 hover:text-red-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded-lg border border-[#E5E5E0] bg-white p-0.5"
              />
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                placeholder="Nombre del color (ej. Salvia)"
                className="flex-1 rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddColor}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E5E5E0] bg-white px-3 py-2 text-xs font-medium hover:border-[#2D2D2D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar
              </button>
            </div>
          </div>

          {/* Etiquetas de búsqueda (tags) */}
          <div>
            <label className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
              Etiquetas de búsqueda (ej. camisa, lino, pantalon, zapatos, joyeria)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-1 text-xs text-[#2D2D2D]"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="text-[#2D2D2D]/45 hover:text-red-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Agregar etiqueta (ej. lino, basicos)"
                className="flex-1 rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#2D2D2D] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E5E5E0] bg-white px-3 py-2 text-xs font-medium hover:border-[#2D2D2D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir
              </button>
            </div>
          </div>

          {/* Imágenes en Supabase Storage */}
          <div>
            <label className="mb-2 block text-xs font-medium text-[#2D2D2D]/75">
              Imágenes de la prenda (Supabase Storage)
            </label>
            <div className="flex flex-wrap gap-3">
              {images.map((url, idx) => (
                <div key={idx} className="relative h-24 w-20 overflow-hidden rounded-xl border border-[#E5E5E0]">
                  <img src={url} alt="Prenda" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-600 shadow-sm"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}

              <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D4C5B9] bg-[#FAF9F6] text-center text-[11px] text-[#2D2D2D]/70 hover:border-[#2D2D2D]">
                <Upload className="mb-1 h-4 w-4" />
                {uploading ? 'Subiendo...' : 'Subir fotos'}
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  disabled={uploading}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#2D2D2D]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#2D2D2D]"
            />
            Prenda visible en la tienda
          </label>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-[#E5E5E0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#E5E5E0] px-5 py-2 text-xs font-medium text-[#2D2D2D]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-full bg-[#2D2D2D] px-6 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear prenda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
