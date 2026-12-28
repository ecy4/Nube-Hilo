import { AlertCircle, Lock, MessageSquare, Star, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AVAILABLE_SIZES } from '../constants/catalog';
import {
  createProductReview,
  deleteProductReview,
  getProductReviews,
} from '../services/reviewService';
import { formatDate } from '../utils/formatters';
import { getFriendlyErrorMessage } from '../utils/security';

function StarRow({ value, size = 'h-3.5 w-3.5' }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${value} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${size} ${
            star <= Math.round(value)
              ? 'fill-[#2D2D2D] text-[#2D2D2D]'
              : 'fill-transparent text-[#D4C5B9]'
          }`}
        />
      ))}
    </div>
  );
}

export default function ProductReviews({ productId }) {
  const { isAuthenticated, isAdmin, user, profile } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [rating, setRating] = useState(5);
  const [sizeBought, setSizeBought] = useState('M');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    getProductReviews(productId)
      .then((data) => {
        if (!active) return;
        setReviews(data);
        setLoadError('');
      })
      .catch((err) => {
        if (active) {
          setLoadError(getFriendlyErrorMessage(err, 'No pudimos cargar las reseñas.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const stats = useMemo(() => {
    if (reviews.length === 0) return { avg: 0, count: 0 };
    const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    return {
      avg: sum / reviews.length,
      count: reviews.length,
    };
  }, [reviews]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!isAuthenticated || !user) {
      setError('Debes iniciar sesión para publicar una reseña.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createProductReview({
        productId,
        userId: user.id,
        authorName: profile?.full_name || user.email?.split('@')[0] || 'Cliente',
        rating,
        sizeBought,
        comment,
      });
      setReviews((prev) => [created, ...prev]);
      setComment('');
      setRating(5);
      setSuccess('Tu reseña ha sido publicada.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'No pudimos guardar tu comentario.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(reviewId) {
    setError('');
    try {
      await deleteProductReview(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'No pudimos eliminar el comentario.'));
    }
  }

  return (
    <section className="mt-16 border-t border-[#E5E5E0] pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#2D2D2D]/50">
            Opiniones de clientes
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D2D2D]">
            Reseñas y Comentarios
          </h2>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#E5E5E0] bg-white px-4 py-2.5">
          <span className="text-2xl font-semibold text-[#2D2D2D]">
            {stats.count > 0 ? stats.avg.toFixed(1) : '—'}
          </span>
          <div>
            <StarRow value={stats.avg} />
            <p className="mt-0.5 text-[11px] text-[#2D2D2D]/60">
              {stats.count} {stats.count === 1 ? 'reseña' : 'reseñas'}
            </p>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Formulario de reseña */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#2D2D2D]">
              <MessageSquare className="h-4 w-4 text-[#9CAF88]" />
              Escribe tu reseña
            </div>

            {!isAuthenticated ? (
              <div className="mt-4 rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6] p-5 text-center">
                <Lock className="mx-auto h-5 w-5 text-[#2D2D2D]/45" />
                <p className="mt-2.5 text-xs leading-relaxed text-[#2D2D2D]/70">
                  Inicia sesión con tu cuenta de Nube &amp; Hilo para compartir tu opinión sobre
                  esta prenda.
                </p>
                <Link
                  to={`/auth?redirect=${encodeURIComponent(`/producto/${productId}`)}`}
                  className="mt-4 inline-flex items-center justify-center rounded-full bg-[#2D2D2D] px-5 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2D2D2D]/90"
                >
                  Ingresar
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#2D2D2D]/75">
                    Calificación
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Calificar con ${star} estrellas`}
                        className="rounded-lg p-1 transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= rating
                              ? 'fill-[#2D2D2D] text-[#2D2D2D]'
                              : 'fill-transparent text-[#D4C5B9]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#2D2D2D]/75">
                    Talla comprada
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {AVAILABLE_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSizeBought(sz)}
                        className={`rounded-lg border py-1.5 text-xs font-medium transition-all ${
                          sizeBought === sz
                            ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                            : 'border-[#E5E5E0] bg-[#FAF9F6] text-[#2D2D2D]/75 hover:border-[#D4C5B9]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#2D2D2D]/75">
                    Tu comentario
                  </label>
                  <textarea
                    required
                    minLength={5}
                    maxLength={1000}
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Cuéntanos sobre la tela, el calce y cómo te quedó la talla..."
                    className="w-full rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6] p-3.5 text-sm text-[#2D2D2D] placeholder:text-[#2D2D2D]/40 focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div className="rounded-xl border border-[#9CAF88] bg-[#9CAF88]/20 px-3.5 py-2.5 text-xs text-[#2D2D2D]">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#2D2D2D] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2D2D2D]/90 disabled:opacity-50"
                >
                  {submitting ? 'Publicando...' : 'Publicar reseña'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Lista de comentarios */}
        <div className="lg:col-span-7">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-3xl border border-[#E5E5E0] bg-white"
                />
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E5E0] bg-white p-10 text-center">
              <p className="text-sm font-medium text-[#2D2D2D]">
                Aún no hay reseñas para esta prenda
              </p>
              <p className="mt-1 text-xs text-[#2D2D2D]/60">
                Sé la primera persona en compartir cómo te quedó y qué te pareció la tela.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {reviews.map((review) => {
                const canDelete =
                  isAuthenticated && (user?.id === review.user_id || isAdmin);
                return (
                  <li
                    key={review.id}
                    className="rounded-3xl border border-[#E5E5E0] bg-white p-5 sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#2D2D2D]">
                            {review.author_name}
                          </span>
                          {review.size_bought && (
                            <span className="rounded-full bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] text-[#2D2D2D]/70 border border-[#E5E5E0]">
                              Talla {review.size_bought}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#2D2D2D]/50">
                          {formatDate(review.created_at)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <StarRow value={review.rating} />
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(review.id)}
                            title="Eliminar comentario"
                            className="rounded-full p-1 text-[#2D2D2D]/40 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#2D2D2D]/80">
                      {review.comment}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
