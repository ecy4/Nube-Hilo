import { AlertCircle, MessageSquare, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteProductReview, getAllReviewsForAdmin } from '../../services/reviewService';
import { formatDate } from '../../utils/formatters';
import { getFriendlyErrorMessage } from '../../utils/security';

export default function ReviewsAdminPanel() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getAllReviewsForAdmin()
      .then((list) => {
        if (active) setReviews(list);
      })
      .catch((err) => {
        if (active) {
          setError(getFriendlyErrorMessage(err, 'No pudimos cargar las reseñas.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(reviewId) {
    if (!window.confirm('¿Eliminar esta reseña permanentemente?')) return;
    setError('');
    try {
      await deleteProductReview(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'No se pudo eliminar la reseña.'));
    }
  }

  return (
    <div className="mt-8 space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#9CAF88]" />
          <h2 className="text-base font-semibold text-[#2D2D2D]">
            Moderación de Reseñas ({reviews.length})
          </h2>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-x-auto rounded-3xl border border-[#E5E5E0] bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[#E5E5E0] bg-[#FAF9F6] text-xs uppercase text-[#2D2D2D]/60">
            <tr>
              <th className="px-5 py-3.5">Prenda</th>
              <th className="px-5 py-3.5">Autor</th>
              <th className="px-5 py-3.5">Calificación</th>
              <th className="px-5 py-3.5">Comentario</th>
              <th className="px-5 py-3.5">Fecha</th>
              <th className="px-5 py-3.5 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E0]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-xs text-[#2D2D2D]/55">
                  Cargando reseñas...
                </td>
              </tr>
            ) : reviews.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-xs text-[#2D2D2D]/60">
                  Aún no hay comentarios publicados por clientes.
                </td>
              </tr>
            ) : (
              reviews.map((rev) => (
                <tr key={rev.id} className="hover:bg-[#FAF9F6]/50">
                  <td className="px-5 py-4 text-xs font-medium text-[#2D2D2D]">
                    {rev.products ? (
                      <Link
                        to={`/producto/${rev.products.slug || rev.products.id}`}
                        className="underline underline-offset-4 hover:text-[#9CAF88]"
                      >
                        {rev.products.name}
                      </Link>
                    ) : (
                      <span className="text-[#2D2D2D]/45">Prenda eliminada</span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-xs text-[#2D2D2D]">
                    <p className="font-medium">{rev.author_name}</p>
                    {rev.size_bought && (
                      <p className="text-[11px] text-[#2D2D2D]/55">Talla {rev.size_bought}</p>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF9F6] px-2.5 py-0.5 text-xs font-medium text-[#2D2D2D] border border-[#E5E5E0]">
                      <Star className="h-3 w-3 fill-[#2D2D2D]" />
                      {rev.rating}/5
                    </span>
                  </td>
                  <td className="max-w-xs px-5 py-4 text-xs leading-relaxed text-[#2D2D2D]/80">
                    {rev.comment}
                  </td>
                  <td className="px-5 py-4 text-xs text-[#2D2D2D]/55">
                    {formatDate(rev.created_at)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(rev.id)}
                      title="Eliminar reseña"
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
