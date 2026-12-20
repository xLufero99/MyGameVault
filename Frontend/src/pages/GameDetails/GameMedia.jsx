import { useEffect, useRef, useState } from 'react';
import RawgImage from '../../components/games/RawgImage.jsx';
import ScreenshotLightbox from '../../components/games/ScreenshotLightbox.jsx';
import { getGameMedia } from '../../services/api.js';

function selectMovies(movies) {
  const selected = {};
  for (const movie of movies) {
    const slot = /gameplay|walkthrough|playthrough|game play/i.test(movie.name || '') ? 'gameplay' : 'trailer';
    if (!selected[slot]) selected[slot] = movie;
  }
  return Object.values(selected);
}

function VideoPlayer({ movie }) {
  const [playing, setPlaying] = useState(false);
  if (!movie.embed_url) return <p className="text-sm text-vault-muted">No se encontró un vídeo reproducible.</p>;

  if (playing) {
    const url = new URL(movie.embed_url);
    url.searchParams.set('autoplay', '1');
    return (
      <iframe title={movie.name || 'Vídeo de YouTube'} src={url.href} width="640" height="360" className="aspect-video h-auto w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
    );
  }

  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label={`Reproducir ${movie.name || 'vídeo'}`} className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-vault-bg focus-visible:outline focus-visible:outline-vault-primary">
      {movie.preview && <img src={movie.preview} alt="" width="480" height="270" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />}
      <span className="relative border border-vault-primary bg-vault-bg/90 px-4 py-3 text-xs font-mono-custom text-vault-primary">▶ REPRODUCIR</span>
    </button>
  );
}

function ScreenshotGallery({ screenshots, gameName, loading }) {
  const [lightboxIndex, setLightboxIndex] = useState(null);
  if (!loading && screenshots.length === 0) return null;

  return (
    <section className="mb-10" aria-busy={loading}>
      <h2 className="mb-4 font-pixel text-vault-primary">CAPTURAS</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {loading ? Array.from({ length: 6 }, (_, index) => (
          <div key={index} aria-hidden="true" className="aspect-video animate-pulse border border-vault-border bg-vault-card2" />
        )) : screenshots.map((shot, index) => (
          <button type="button" key={shot.id ?? shot.image ?? index} onClick={() => setLightboxIndex(index)} aria-label={`Abrir captura ${index + 1} de ${screenshots.length}`} className="group aspect-video overflow-hidden border border-vault-border bg-vault-card2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
            <RawgImage src={shot.image} alt={`Captura ${index + 1} de ${gameName}`} sizes="(min-width: 768px) 248px, (min-width: 640px) 31vw, 46vw" width="420" height="236" className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]" fallback={<span className="text-xs text-vault-muted">Sin imagen</span>} />
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-vault-muted">Haz clic en una captura para ampliarla y navegar por la galería. Imágenes proporcionadas por RAWG.</p>
      {lightboxIndex !== null && <ScreenshotLightbox images={screenshots} initialIndex={lightboxIndex} gameName={gameName} onClose={() => setLightboxIndex(null)} />}
    </section>
  );
}

export default function GameMedia({ id, gameName }) {
  const ref = useRef(null);
  const [nearViewport, setNearViewport] = useState(() => typeof IntersectionObserver === 'undefined');
  const [screenshots, setScreenshots] = useState([]);
  const [movies, setMovies] = useState([]);
  const [screenshotsLoading, setScreenshotsLoading] = useState(true);
  const [moviesLoading, setMoviesLoading] = useState(true);
  const [mediaError, setMediaError] = useState('');

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNearViewport(true);
      observer.disconnect();
    }, { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!nearViewport) return undefined;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const reportError = (error) => {
      if (!controller.signal.aborted) setMediaError(error.message || 'No se pudo cargar el contenido multimedia.');
    };

    void getGameMedia(id, 'screenshots', options)
      .then((data) => { if (!controller.signal.aborted) setScreenshots(data); })
      .catch(reportError)
      .finally(() => { if (!controller.signal.aborted) setScreenshotsLoading(false); });
    void getGameMedia(id, 'youtube-videos', options)
      .then((data) => { if (!controller.signal.aborted) setMovies(selectMovies(data)); })
      .catch(reportError)
      .finally(() => { if (!controller.signal.aborted) setMoviesLoading(false); });

    return () => controller.abort();
  }, [id, nearViewport]);

  return (
    <div ref={ref}>
      <ScreenshotGallery screenshots={screenshots} gameName={gameName} loading={screenshotsLoading} />
      <section className="mb-10" aria-busy={moviesLoading}>
        <h2 className="mb-4 font-pixel text-vault-primary">TRAILERS Y GAMEPLAYS</h2>
        {moviesLoading && <p className="text-sm text-vault-muted" role="status">CARGANDO MULTIMEDIA...</p>}
        {!moviesLoading && movies.length === 0 && <p className="text-sm text-vault-muted">No hay vídeos disponibles para este juego.</p>}
        {mediaError && <p className="mt-2 text-sm text-vault-red">{mediaError}</p>}
        <div className="space-y-5">
          {movies.map((movie) => (
            <div key={movie.id} className="border border-vault-border bg-vault-card p-3">
              <p className="mb-2 text-sm text-vault-cyan">▶ {movie.name || 'Trailer'}</p>
              <VideoPlayer movie={movie} />
            </div>
          ))}
        </div>
        {movies.length > 0 && <p className="mt-2 text-xs text-vault-muted">Mostrando como máximo un trailer y un gameplay.</p>}
      </section>
    </div>
  );
}
