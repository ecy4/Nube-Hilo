import { Ruler, X } from 'lucide-react';

const SIZE_ROWS = [
  { size: 'XS', chest: '82 - 86', waist: '64 - 68', hip: '88 - 92' },
  { size: 'S', chest: '86 - 92', waist: '68 - 74', hip: '92 - 98' },
  { size: 'M', chest: '92 - 98', waist: '74 - 80', hip: '98 - 104' },
  { size: 'L', chest: '98 - 104', waist: '80 - 86', hip: '104 - 110' },
  { size: 'XL', chest: '104 - 112', waist: '86 - 94', hip: '110 - 118' },
];

export default function SizeGuideModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#2D2D2D]/35 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-[#E5E5E0] bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-4">
          <div className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-[#9CAF88]" />
            <h2 className="text-base font-semibold text-[#2D2D2D]">Guía de Tallas (cm)</h2>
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

        <p className="mt-4 text-xs leading-relaxed text-[#2D2D2D]/65">
          Medidas orientativas del cuerpo en centímetros. Nuestras prendas tienen un corte
          minimalista ligeramente relajado. Si estás entre dos tallas, elige la menor para un
          calce más estructurado o la mayor para una caída fluida.
        </p>

        <div className="mt-5 overflow-hidden rounded-2xl border border-[#E5E5E0]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#2D2D2D]/60">
              <tr>
                <th className="px-4 py-3">Talla</th>
                <th className="px-4 py-3">Pecho</th>
                <th className="px-4 py-3">Cintura</th>
                <th className="px-4 py-3">Cadera</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E0]">
              {SIZE_ROWS.map((row) => (
                <tr key={row.size} className="hover:bg-[#FAF9F6]/60">
                  <td className="px-4 py-3 font-semibold text-[#2D2D2D]">{row.size}</td>
                  <td className="px-4 py-3 text-[#2D2D2D]/80">{row.chest} cm</td>
                  <td className="px-4 py-3 text-[#2D2D2D]/80">{row.waist} cm</td>
                  <td className="px-4 py-3 text-[#2D2D2D]/80">{row.hip} cm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#2D2D2D] px-5 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
