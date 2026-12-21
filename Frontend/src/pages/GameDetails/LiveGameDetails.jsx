import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { getLocationFrom } from "../../utils/authNavigation";
import { isValidUserId } from "../../services/profile";
import { addToLibrary, createReviewWithRating, deleteReview, getDiscoverGame, getLibrary, getReviews, getReviewsByExternalId, toggleReviewLike, updateReview } from "../../services/api";
import { ScoreBadge } from "../../components/ui/ScoreBar";
import RawgImage from "../../components/games/RawgImage.jsx";
import GameMedia from "./GameMedia.jsx";

function GameDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10" aria-busy="true">
      <p className="font-mono-custom text-xs text-vault-muted" role="status">CARGANDO JUEGO...</p>
      <div className="mt-6 grid gap-8 md:grid-cols-[260px_1fr]" aria-hidden="true">
        <div className="aspect-[3/4] animate-pulse border border-vault-border bg-vault-card2" />
        <div className="space-y-4">
          <div className="h-9 w-3/4 bg-vault-card2" />
          <div className="h-24 bg-vault-card2" />
          <div className="h-6 w-2/3 bg-vault-card2" />
          <div className="h-24 bg-vault-card2" />
        </div>
      </div>
    </div>
  );
}

function LiveGameDetailsContent({ id }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const [game, setGame] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [content, setContent] = useState("");
  const [rating, setRating] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [libraryEntry, setLibraryEntry] = useState(null);
  const [showLibraryStatus, setShowLibraryStatus] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("plan_to_play");
  const [editingReview, setEditingReview] = useState(null);
  const [reviewMenu, setReviewMenu] = useState(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    void getDiscoverGame(id, { signal: controller.signal })
      .then((data) => { if (active) setGame(data); })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    void getReviewsByExternalId(id)
      .then((data) => { if (active) setReviews(data); })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setReviewsLoading(false));
    return () => { active = false; controller.abort(); };
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated) { setLibraryEntry(null); return; }
    getLibrary()
      .then((entries) => setLibraryEntry(entries.find((entry) => String(entry.external_id) === String(id)) ?? null))
      .catch(() => setLibraryEntry(null));
  }, [id, isAuthenticated]);

  async function submitReview(event) {
    event.preventDefault();
    if (!isAuthenticated) return navigate("/login", { state: { from: getLocationFrom(location) } });
    setSending(true); setError("");
    if (!rating) { setError("Selecciona una puntuación del 1 al 10."); setSending(false); return; }
    try {
      const created = await createReviewWithRating({ externalId: id, rating, content });
      setContent(""); setRating(0);
      setReviews(await getReviews(created.game_id));
      toast.success("Reseña publicada.", { dedupeKey: `review-publish-${id}` });
    } catch {
      toast.error("No se pudo publicar la reseña. Inténtalo de nuevo.", { dedupeKey: `review-publish-error-${id}` });
    }
    finally { setSending(false); }
  }

  async function saveToLibrary() {
    if (!isAuthenticated) return navigate("/login", { state: { from: `/games/${id}` } });
    setShowLibraryStatus(true);
  }

  async function confirmLibraryStatus() {
    try {
      const entry = await addToLibrary({ externalId: id, status: selectedStatus });
      setLibraryEntry(entry);
      setShowLibraryStatus(false);
      toast.success("Juego añadido a tu biblioteca.", { dedupeKey: `library-add-${id}` });
    } catch {
      toast.error("No se pudo añadir el juego a tu biblioteca.", { dedupeKey: `library-add-error-${id}` });
    }
  }

  async function saveReviewEdit(event) {
    event.preventDefault(); setSending(true); setError("");
    try {
      await updateReview(editingReview.id, { content: editingReview.content, rating: editingReview.rating });
      setReviews(await getReviewsByExternalId(id));
      setEditingReview(null);
      toast.success("Reseña actualizada.", { dedupeKey: `review-edit-${editingReview.id}` });
    } catch {
      toast.error("No se pudo actualizar la reseña.", { dedupeKey: `review-edit-error-${editingReview.id}` });
    } finally { setSending(false); }
  }

  async function removeReview(reviewId) {
    if (!window.confirm("¿Eliminar esta reseña?")) return;
    try {
      await deleteReview(reviewId);
      setReviews(await getReviewsByExternalId(id));
      toast.success("Reseña eliminada.", { dedupeKey: `review-delete-${reviewId}` });
    } catch {
      toast.error("No se pudo eliminar la reseña.", { dedupeKey: `review-delete-error-${reviewId}` });
    }
  }

  async function likeReview(review) {
    if (!isAuthenticated) return navigate("/login", { state: { from: getLocationFrom(location) } });
    const wasLiked = Boolean(review.liked_by_current_user);
    setReviews((current) => current.map((item) => item.id === review.id ? {
      ...item,
      liked_by_current_user: !wasLiked,
      likes_count: Math.max(0, (item.likes_count || 0) + (wasLiked ? -1 : 1)),
    } : item));
    try {
      await toggleReviewLike(review.id, wasLiked);
    } catch (e) {
      setReviews((current) => current.map((item) => item.id === review.id ? {
        ...item,
        liked_by_current_user: wasLiked,
        likes_count: Math.max(0, (item.likes_count || 0) + (wasLiked ? 1 : -1)),
      } : item));
      setError(e.message);
    }
  }

  if (loading) return <GameDetailLoading />;
  if (!game) return <div className="p-10 text-center font-mono-custom text-vault-red">{error || "Juego no encontrado"}</div>;
  const genres = (game.genres || []).map((item) => item.name);
  const platforms = (game.platforms || []).map((item) => item.platform?.name).filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Link to="/games" className="font-mono-custom text-xs text-vault-muted hover:text-vault-primary">&lt; VOLVER AL CATÁLOGO</Link>
      <div className="mt-6 grid gap-8 md:grid-cols-[260px_1fr]">
        <div className="aspect-[3/4] self-start overflow-hidden border border-vault-border bg-vault-card2">
          <RawgImage src={game.background_image} alt={`Portada de ${game.name}`} priority size={1280} widths={[1280]} sizes="(min-width: 768px) 260px, calc(100vw - 32px)" width="640" height="853" className="h-full w-full object-cover" fallback={<span className="flex h-full items-center justify-center text-vault-muted">Sin portada</span>} />
        </div>
        <div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <h1 className="text-3xl font-bold text-vault-text">{game.name}</h1>
            <div className="shrink-0">
              <button type="button" onClick={saveToLibrary} disabled={Boolean(libraryEntry)} className={`border px-4 py-3 font-mono-custom text-xs ${libraryEntry ? "cursor-default border-vault-green text-vault-green" : "border-vault-primary text-vault-primary hover:bg-vault-primary hover:text-vault-bg"}`}>{libraryEntry ? "✓ YA ESTÁ EN TU BIBLIOTECA" : "+ AÑADIR A MI BIBLIOTECA"}</button>
              {showLibraryStatus && <div className="mt-3 border border-vault-primary bg-vault-card p-4">
                <p className="mb-3 font-pixel text-xs text-vault-primary">ELIGE EL ESTADO DEL JUEGO</p>
                <select value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value)} className="mb-3 w-full border border-vault-border bg-vault-bg px-3 py-2 text-xs text-vault-text">
                  <option value="plan_to_play">POR JUGAR</option>
                  <option value="playing">JUGANDO</option>
                  <option value="completed">COMPLETADO</option>
                  <option value="on_hold">EN PAUSA</option>
                  <option value="dropped">ABANDONADO</option><option value="pending">PENDIENTE</option>
                </select>
                <div className="flex gap-2">
                  <button type="button" onClick={confirmLibraryStatus} className="border border-vault-primary px-3 py-2 text-xs text-vault-primary hover:bg-vault-primary hover:text-vault-bg">AÑADIR</button>
                  <button type="button" onClick={() => setShowLibraryStatus(false)} className="border border-vault-border px-3 py-2 text-xs text-vault-muted">CANCELAR</button>
                </div>
              </div>}
            </div>
          </div>
          <p className="mt-3 text-vault-muted">{game.description_raw || "Sin descripción disponible."}</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-mono-custom">
            {[...genres, ...platforms].map((item) => <span key={item} className="border border-vault-border px-2 py-1 text-vault-muted">{item}</span>)}
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="border border-vault-cyan bg-vault-card p-4"><p className="text-xs text-vault-cyan">VALORACIÓN GENERAL · RAWG</p><strong className="text-2xl text-vault-text">{game.rating || "—"}/5</strong><p className="text-xs text-vault-muted">{game.ratings_count || 0} votos externos</p></div>
            <div className="border border-vault-primary bg-vault-card p-4"><p className="text-xs text-vault-primary">COMUNIDAD MYGAMEVAULT</p><strong className="text-2xl text-vault-text">AÚN SIN VALORACIONES</strong><p className="text-xs text-vault-muted">Sé la primera persona en reseñarlo.</p></div>
          </div>
        </div>
      </div>
      <section className="mt-10 max-w-3xl">
        <GameMedia id={id} gameName={game.name} />
        <h2 className="mb-4 font-pixel text-vault-primary">RESEÑAS MYGAMEVAULT</h2>
        <form onSubmit={submitReview} className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono-custom text-xs text-vault-muted">
            <span>MI VALORACIÓN:</span>
            {[1,2,3,4,5,6,7,8,9,10].map((value) => <button key={value} type="button" onClick={() => setRating(value)} aria-pressed={rating === value} className={`border px-2 py-1 ${rating === value ? "border-vault-primary bg-vault-primary text-vault-bg" : "border-vault-border text-vault-muted"}`}>{value}</button>)}
          </div>
          <div className="flex gap-3">
            <textarea aria-label="Escribe tu reseña" value={content} onChange={(e) => setContent(e.target.value)} maxLength={5000} placeholder={isAuthenticated ? "Escribe tu reseña... (opcional)" : "Inicia sesión para reseñar"} className="min-h-24 min-w-0 flex-1 border border-vault-border bg-vault-card p-3 text-sm text-vault-text" />
            <button type="submit" disabled={sending || reviewsLoading} className="self-end border border-vault-primary bg-vault-primary px-4 py-3 font-mono-custom text-xs text-vault-bg">{sending ? "GUARDANDO" : "PUBLICAR"}</button>
          </div>
        </form>
        {error && <p className="mb-4 text-sm text-vault-red">{error}</p>}
        {reviewsLoading && <p className="text-sm text-vault-muted" role="status">CARGANDO RESEÑAS...</p>}
        {!reviewsLoading && reviews.length === 0 && <p className="text-sm text-vault-muted">Aún no hay reseñas de la comunidad.</p>}
        {reviews.map((review) => {
          const profilePath = isValidUserId(review.user_id) ? `/users/${review.user_id}` : "";
          const isOwner = user?.id && String(user.id) === String(review.user_id);
          return (
            <article key={review.id} className="mb-3 border border-vault-border bg-vault-card p-4 text-sm text-vault-text">
              <div className="mb-2 flex items-center justify-between gap-3">
                {profilePath ? (
                  <Link to={profilePath} className="text-vault-primary underline decoration-vault-primary/50 underline-offset-4 hover:text-vault-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">@{review.username}</Link>
                ) : (
                  <strong className="text-vault-primary">@{review.username}</strong>
                )}
                <div className="flex items-center gap-2"><ScoreBadge score={review.rating} size="xs" />{isOwner && review.content && <div className="relative"><button type="button" aria-label="Acciones de la reseña" onClick={() => setReviewMenu(reviewMenu === review.id ? null : review.id)} className="px-1 text-lg leading-none text-vault-muted hover:text-vault-primary">⋮</button>{reviewMenu === review.id && <div className="absolute right-0 z-10 mt-1 min-w-28 border border-vault-primary bg-vault-card p-1"><button type="button" className="block w-full px-2 py-1 text-left text-xs hover:bg-vault-primary hover:text-vault-bg" onClick={() => { setEditingReview({ id: review.id, content: review.content || "", rating: review.rating || 1 }); setReviewMenu(null); }}>EDITAR</button><button type="button" className="block w-full px-2 py-1 text-left text-xs text-vault-red hover:bg-vault-red hover:text-vault-bg" onClick={() => { setReviewMenu(null); void removeReview(review.id); }}>ELIMINAR</button></div>}</div>}</div>
              </div>
              {review.content && <p>{review.content}</p>}
              {review.content && <button type="button" onClick={() => likeReview(review)} className={`mt-3 border px-2 py-1 text-xs transition-colors ${review.liked_by_current_user ? "border-vault-red bg-vault-red/10 text-vault-red" : "border-vault-border text-vault-muted hover:border-vault-red hover:text-vault-red"}`}>{review.liked_by_current_user ? "♥ TE GUSTA" : "♡ ME GUSTA"} ({review.likes_count || 0})</button>}
            </article>
          );
        })}
        {editingReview && <form onSubmit={saveReviewEdit} className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"><div className="w-full max-w-lg border border-vault-primary bg-vault-card p-5"><h3 className="mb-4 font-pixel text-vault-primary">EDITAR RESEÑA</h3><div className="mb-3 flex flex-wrap gap-2">{[1,2,3,4,5,6,7,8,9,10].map((value) => <button key={value} type="button" onClick={() => setEditingReview({ ...editingReview, rating: value })} className={`border px-2 py-1 text-xs ${editingReview.rating === value ? "border-vault-primary bg-vault-primary text-vault-bg" : "border-vault-border text-vault-muted"}`}>{value}</button>)}</div><textarea value={editingReview.content} onChange={(event) => setEditingReview({ ...editingReview, content: event.target.value })} maxLength={5000} className="min-h-28 w-full border border-vault-border bg-vault-bg p-3 text-sm text-vault-text" /><div className="mt-3 flex gap-2"><button type="submit" disabled={sending} className="border border-vault-primary bg-vault-primary px-3 py-2 text-xs text-vault-bg">{sending ? "GUARDANDO" : "GUARDAR"}</button><button type="button" onClick={() => setEditingReview(null)} className="border border-vault-border px-3 py-2 text-xs text-vault-muted">CANCELAR</button></div></div></form>}
      </section>
    </div>
  );
}

export default function LiveGameDetails() {
  const { id } = useParams();
  return <LiveGameDetailsContent key={id} id={id} />;
}
