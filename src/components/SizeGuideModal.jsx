import { Ruler, X } from 'lucide-react';
import { useState } from 'react';

const TABS = [
  { id: 'superior', label: 'Superior / Vestidos' },
  { id: 'pantalones', label: 'Pantalones' },
  { id: 'zapatos', label: 'Zapatos' },
  { id: 'joyeria', label: 'Joyería / Accesorios' },
];

const SUPERIOR_ROWS = [
  { size: 'XS', co: '4 - 6', chest: '80 - 84', waist: '62 - 66', hip: '86 - 90' },
  { size: 'S', co: '6 - 8', chest: '85 - 89', waist: '67 - 71', hip: '91 - 95' },
  { size: 'M', co: '8 - 10', chest: '90 - 95', waist: '72 - 77', hip: '96 - 101' },
  { size: 'L', co: '12', chest: '96 - 102', waist: '78 - 84', hip: '102 - 108' },
  { size: 'XL', co: '14', chest: '103 - 110', waist: '85 - 92', hip: '109 - 116' },
];

const PANTALON_ROWS = [
  { size: 'XS', num: '6 (26)', waist: '62 - 66', hip: '86 - 90', length: '98 cm' },
  { size: 'S', num: '8 (28)', waist: '67 - 71', hip: '91 - 95', length: '100 cm' },
  { size: 'M', num: '10 (30)', waist: '72 - 77', hip: '96 - 101', length: '102 cm' },
  { size: 'L', num: '12 (32)', waist: '78 - 84', hip: '102 - 108', length: '104 cm' },
  { size: 'XL', num: '14 (34)', waist: '85 - 92', hip: '109 - 116', length: '105 cm' },
];

const ZAPATOS_ROWS = [
  { co: '35', eu: '36', cm: '22.5 cm' },
  { co: '36', eu: '37', cm: '23.2 cm' },
  { co: '37', eu: '38', cm: '23.8 cm' },
  { co: '38', eu: '39', cm: '24.5 cm' },
  { co: '39', eu: '40', cm: '25.2 cm' },
  { co: '40', eu: '41', cm: '25.8 cm' },
  { co: '41+', eu: '42+', cm: '26.5+ cm' },
];

const JOYERIA_RINGS = [
  { size: '5 (XS)', diameter: '15.7 mm', circ: '49.3 mm' },
  { size: '6 (S)', diameter: '16.5 mm', circ: '51.9 mm' },
  { size: '7 (M)', diameter: '17.3 mm', circ: '54.4 mm' },
  { size: '8 (L)', diameter: '18.1 mm', circ: '57.0 mm' },
];

function detectTabFromCategory(category = '') {
  const norm = String(category).toLowerCase();
  if (norm.includes('pantal') || norm.includes('jean') || norm.includes('falda')) {
    return 'pantalones';
  }
  if (norm.includes('zapat') || norm.includes('calzad') || norm.includes('tenis')) {
    return 'zapatos';
  }
  if (norm.includes('joy') || norm.includes('accesor') || norm.includes('anill') || norm.includes('collar')) {
    return 'joyeria';
  }
  return 'superior';
}

export default function SizeGuideModal({ isOpen, onClose, category = '' }) {
  const defaultTab = detectTabFromCategory(category);
  const [selectedTab, setSelectedTab] = useState(null);
  const activeTab = selectedTab || defaultTab;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#2D2D2D]/35 backdrop-blur-[2px]"
      />

      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
          <div className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-[#9CAF88]" />
            <h2 className="text-base font-semibold text-[#2D2D2D]">
              Guía de Tallas — Estándar Colombia
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de tallas"
            className="rounded-full p-1.5 text-[#2D2D2D]/60 transition-colors hover:bg-[#FAF9F6] hover:text-[#2D2D2D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pestañas por categoría */}
        <div className="mt-4 flex flex-nowrap gap-2 overflow-x-auto pb-1 no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTab(t.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === t.id
                  ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                  : 'border border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/75 hover:border-[#D4C5B9]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB: ROPA SUPERIOR / VESTIDOS / ABRIGOS */}
        {activeTab === 'superior' && (
          <div className="mt-5 space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-[#E5E5E0]">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#2D2D2D]/60">
                  <tr>
                    <th className="px-4 py-3">Talla</th>
                    <th className="px-4 py-3">Equiv. CO</th>
                    <th className="px-4 py-3">Pecho (cm)</th>
                    <th className="px-4 py-3">Cintura (cm)</th>
                    <th className="px-4 py-3">Cadera (cm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {SUPERIOR_ROWS.map((row) => (
                    <tr key={row.size} className="hover:bg-[#FAF9F6]/60">
                      <td className="px-4 py-3 font-semibold text-[#2D2D2D]">{row.size}</td>
                      <td className="px-4 py-3 font-medium text-[#2D2D2D]">{row.co}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.chest}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.waist}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.hip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6] p-4 text-xs text-[#2D2D2D]/75">
              <p className="font-semibold text-[#2D2D2D]">¿Cómo medirte?</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>
                  <strong>Pecho:</strong> rodea la parte más prominente manteniendo la cinta
                  horizontal.
                </li>
                <li>
                  <strong>Cintura:</strong> mide alrededor de la parte más estrecha del torso.
                </li>
                <li>
                  <strong>Cadera:</strong> rodea la parte más ancha con los pies juntos.
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* TAB: PANTALONES */}
        {activeTab === 'pantalones' && (
          <div className="mt-5 space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-[#E5E5E0]">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#2D2D2D]/60">
                  <tr>
                    <th className="px-4 py-3">Talla</th>
                    <th className="px-4 py-3">Talla Numérica</th>
                    <th className="px-4 py-3">Cintura (cm)</th>
                    <th className="px-4 py-3">Cadera (cm)</th>
                    <th className="px-4 py-3">Largo aprox.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {PANTALON_ROWS.map((row) => (
                    <tr key={row.size} className="hover:bg-[#FAF9F6]/60">
                      <td className="px-4 py-3 font-semibold text-[#2D2D2D]">{row.size}</td>
                      <td className="px-4 py-3 font-medium text-[#2D2D2D]">{row.num}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.waist}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.hip}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: ZAPATOS */}
        {activeTab === 'zapatos' && (
          <div className="mt-5 space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-[#E5E5E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#2D2D2D]/60">
                  <tr>
                    <th className="px-4 py-3">Talla CO</th>
                    <th className="px-4 py-3">Talla EU</th>
                    <th className="px-4 py-3">Largo del pie (cm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {ZAPATOS_ROWS.map((row) => (
                    <tr key={row.co} className="hover:bg-[#FAF9F6]/60">
                      <td className="px-4 py-3 font-semibold text-[#2D2D2D]">{row.co}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.eu}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.cm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[#2D2D2D]/65">
              Apoya tu pie sobre una hoja contra la pared y mide desde el talón hasta la punta del
              dedo más largo.
            </p>
          </div>
        )}

        {/* TAB: JOYERÍA / ACCESORIOS */}
        {activeTab === 'joyeria' && (
          <div className="mt-5 space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-[#E5E5E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#2D2D2D]/60">
                  <tr>
                    <th className="px-4 py-3">Anillo</th>
                    <th className="px-4 py-3">Diámetro interior</th>
                    <th className="px-4 py-3">Circunferencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {JOYERIA_RINGS.map((row) => (
                    <tr key={row.size} className="hover:bg-[#FAF9F6]/60">
                      <td className="px-4 py-3 font-semibold text-[#2D2D2D]">{row.size}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.diameter}</td>
                      <td className="px-4 py-3 text-[#2D2D2D]/80">{row.circ}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6] p-4 text-xs text-[#2D2D2D]/75">
              <p className="font-semibold text-[#2D2D2D]">Largo estándar de cadenas</p>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[#E5E5E0] bg-white p-2.5">
                  <p className="font-semibold text-[#2D2D2D]">40 cm</p>
                  <p className="text-[11px] text-[#2D2D2D]/60">Gargantilla</p>
                </div>
                <div className="rounded-xl border border-[#E5E5E0] bg-white p-2.5">
                  <p className="font-semibold text-[#2D2D2D]">45 cm</p>
                  <p className="text-[11px] text-[#2D2D2D]/60">Clavícula</p>
                </div>
                <div className="rounded-xl border border-[#E5E5E0] bg-white p-2.5">
                  <p className="font-semibold text-[#2D2D2D]">50 cm</p>
                  <p className="text-[11px] text-[#2D2D2D]/60">Escote medio</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-full bg-[#2D2D2D] px-5 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
