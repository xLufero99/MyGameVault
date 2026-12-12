import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { games, mockReviews } from '../../data/games.js';
import { ScoreBadge, ScoreBar } from '../../components/ui/ScoreBar.jsx';
import { isValidScore, scoreColor } from '../../utils/score.js';
import GameCard from '../../components/games/GameCard.jsx';
import FloatingMusicPlayer from '../../components/ui/FloatingMusicPlayer.jsx';

const STATUS_OPTIONS = [
  { value: 'playing', label: '▶ JUGANDO' },
  { value: 'completed', label: '✓ COMPLETADO' },
  { value: 'paused', label: '|| PAUSADO' },
  { value: 'planned', label: '+ PENDIENTE' },
  { value: 'dropped', label: 'X ABANDONADO' },
];

const TABS = [
  { id: 'descripcion', label: 'DESCRIPCIÓN' },
  { id: 'resenas', label: 'RESEÑAS' },
  { id: 'relacionados', label: 'RELACIONADOS' },
  { id: 'estadisticas', label: 'ESTADÍSTICAS' },
];

function formatMembers(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(0)}K`;
  return String(value);
}

function safeText(value, fallback = 'Sin información') {
  if (typeof value === 'string' && value.trim() !== '') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function CoverImage({ src, alt, className, style }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center border border-vault-border bg-vault-card2 text-vault-muted font-pixel ${className || ''}`}
        style={style}
        aria-label={alt}
        role="img"
      >
        <span style={{ fontSize: '0.45rem', letterSpacing: '0.08em' }}>SIN PORTADA</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function NotFoundState() {
  return (
    <div className="animate-fade max-w-7xl mx-auto px-4 py-16">
      <div className="border border-vault-border bg-vault-card p-10 text-center max-w-2xl mx-auto">
        <div className="text-5xl mb-5 text-vault-muted" aria-hidden="true">:/</div>
        <h1 className="font-pixel text-vault-red mb-3" style={{ fontSize: '0.75rem', letterSpacing: '0.08em', lineHeight: 1.8 }}>
          VIDEOJUEGO NO ENCONTRADO
        </h1>
        <p className="font-mono-custom text-vault-muted mb-8" style={{ fontSize: '0.75rem', lineHeight: 1.8 }}>
          El identificador no coincide con ningún juego del catálogo actual.
        </p>
        <Link
          to="/games"
          className="inline-flex items-center gap-2 px-5 py-3 border border-vault-primary text-vault-primary font-mono-custom hover:shadow-primary transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
          style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}
        >
          &lt; VOLVER AL CATÁLOGO
        </Link>
      </div>
    </div>
  );
}

function GameDetailsContent({ game }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(TABS[0].id);
  const tabRefs = useRef({});

  const related = games
    .filter((item) => item.id !== game.id && Array.isArray(item.genre) && Array.isArray(game.genre) && item.genre.some((genre) => game.genre.includes(genre)))
    .slice(0, 4);

  const genres = Array.isArray(game.genre) ? game.genre : [];
  const platforms = Array.isArray(game.platform) ? game.platform : [];
  const tags = Array.isArray(game.tags) ? game.tags : [];
  const scoreValue = isValidScore(game.score) ? game.score : null;
  const reviews = Array.isArray(mockReviews) ? mockReviews : [];

  function goToLogin() {
    navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
  }

  function focusTab(tabId) {
    const node = tabRefs.current[tabId];
    if (node) node.focus();
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    focusTab(nextTab.id);
  }

  return (
    <div className="animate-fade relative">
      <FloatingMusicPlayer />
      <div className="border-b border-vault-border bg-vault-card">
        <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-2 text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>
          <Link to="/" className="hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">INICIO</Link>
          <span aria-hidden="true">&gt;</span>
          <Link to="/games" className="hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">JUEGOS</Link>
          <span aria-hidden="true">&gt;</span>
          <span className="text-vault-text truncate">{safeText(game.title, 'Juego')}</span>
        </div>
      </div>

      <div className="relative overflow-hidden scanlines" style={{ height: 200 }}>
        {game.cover ? (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${game.cover})`, filter: 'brightness(0.25) saturate(0.5)' }}
            aria-hidden="true"
          />
        ) : (
          <div className="absolute inset-0 bg-vault-card2" aria-hidden="true" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-vault-bg to-transparent" aria-hidden="true" />
      </div>

      <div className="max-w-7xl mx-auto px-4 -mt-8 pb-16 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] lg:grid-cols-[220px_1fr_280px] gap-6">
          <div className="shrink-0 w-full max-w-[240px] md:max-w-none">
            <CoverImage
              src={game.cover}
              alt={`Portada de ${safeText(game.title, 'videojuego')}`}
              className="w-full border border-vault-border object-cover"
              style={{ aspectRatio: '3/4' }}
            />
          </div>

          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-bold text-vault-text mb-2 leading-tight">
              {safeText(game.title, 'Título no disponible')}
            </h1>

            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <span className="text-vault-muted font-mono-custom" style={{ fontSize: '0.7rem' }}>
                {safeText(game.year, 'Año N/D')}
              </span>
              <span className="text-vault-border" aria-hidden="true">|</span>
              <span className="text-vault-muted" style={{ fontSize: '0.8rem' }}>{safeText(game.developer)}</span>
              <span className="text-vault-border" aria-hidden="true">|</span>
              <span className="text-vault-muted font-mono-custom" style={{ fontSize: '0.7rem' }}>
                {formatMembers(game.members)} miembros
              </span>
            </div>

            <div className="flex flex-wrap gap-2 mb-5">
              {genres.map((genre) => (
                <span key={genre} className="text-xs px-2 py-1 border border-vault-primary/30 bg-vault-primary/5 text-vault-primary">
                  {genre}
                </span>
              ))}
              {platforms.map((platform) => (
                <span key={platform} className="text-xs px-2 py-1 border border-vault-border bg-vault-card2 text-vault-muted">
                  {platform}
                </span>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 mb-5 border border-vault-border bg-vault-card p-4">
              <div className="text-center shrink-0">
                <ScoreBadge score={game.score} size="lg" />
                <div className="mt-1 text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>
                  SCORE MEDIO
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="mb-1 text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>
                  PUNTUACIÓN MEDIA
                </div>
                <ScoreBar score={game.score} size="md" />
                <div className="mt-2 flex justify-between gap-3 text-vault-muted font-mono-custom flex-wrap" style={{ fontSize: '0.6rem' }}>
                  <span>{typeof game.ranked === 'number' ? `#${game.ranked} RANKING GLOBAL` : 'RANKING NO DISPONIBLE'}</span>
                  <span>{formatMembers(game.members)} MIEMBROS</span>
                </div>
              </div>
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span key={tag} className="text-xs px-2 py-0.5 bg-vault-card2 border border-vault-border text-vault-muted">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 min-w-0">
            <div className="border border-vault-border bg-vault-card p-4">
              <div className="text-xs mb-3 font-pixel text-vault-cyan glow-cyan" style={{ fontSize: '0.55rem' }}>
                &gt; TU PUNTUACIÓN
              </div>
              <p className="text-vault-muted font-mono-custom mb-3" style={{ fontSize: '0.6rem', lineHeight: 1.7 }}>
                Inicia sesión para puntuar este juego.
              </p>
              <div className="grid grid-cols-5 gap-1 mb-3" aria-label="Selector visual de puntuación (requiere inicio de sesión)">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={goToLogin}
                    className="min-h-7 text-xs border border-vault-border bg-vault-card2 text-vault-muted hover:border-vault-primary hover:text-vault-primary transition-all duration-150 font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    style={{ fontSize: '0.55rem' }}
                    aria-label={`Puntuar ${n} de 10 (requiere inicio de sesión)`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={goToLogin}
                className="w-full text-xs py-2 border border-vault-border hover:border-vault-primary hover:text-vault-primary transition-colors text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                style={{ fontSize: '0.65rem' }}
              >
                INICIAR SESIÓN PARA PUNTUAR
              </button>
            </div>

            <div className="border border-vault-border bg-vault-card p-4">
              <div className="text-xs mb-3 font-pixel text-vault-primary glow-primary" style={{ fontSize: '0.55rem' }}>
                &gt; MI LISTA
              </div>
              <div className="space-y-1.5">
                {STATUS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={goToLogin}
                    className="w-full text-left px-3 py-2 text-xs border border-vault-border bg-transparent text-vault-muted hover:border-vault-primary hover:text-vault-primary transition-all duration-150 font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    style={{ fontSize: '0.65rem' }}
                    aria-label={`${option.label} (requiere inicio de sesión)`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-vault-muted font-mono-custom" style={{ fontSize: '0.58rem', lineHeight: 1.7 }}>
                Estado de biblioteca no guardado (requiere autenticación).
              </p>
            </div>

            <div className="border border-vault-border bg-vault-card p-4 space-y-2.5">
              {[
                { label: 'DESARROLLADOR', value: safeText(game.developer) },
                { label: 'PUBLISHER', value: safeText(game.publisher) },
                { label: 'AÑO', value: safeText(game.year) },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-0.5 text-vault-muted font-mono-custom" style={{ fontSize: '0.55rem', letterSpacing: '0.08em' }}>
                    {item.label}
                  </div>
                  <div className="text-sm text-vault-text">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8">
          <div className="flex border-b border-vault-border mb-6 overflow-x-auto" role="tablist" aria-label="Secciones del juego">
            {TABS.map((tab, index) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(node) => { tabRefs.current[tab.id] = node; }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`panel-${tab.id}`}
                  id={`tab-${tab.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`px-5 py-3 text-xs border-b-2 transition-all duration-150 -mb-px font-mono-custom whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                    active ? 'text-vault-primary border-vault-primary' : 'text-vault-muted border-transparent'
                  }`}
                  style={{ fontSize: '0.65rem', letterSpacing: '0.06em' }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'descripcion' && (
            <div id="panel-descripcion" role="tabpanel" aria-labelledby="tab-descripcion" tabIndex={0} className="max-w-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
              <p className="text-sm text-vault-text/80 leading-relaxed mb-6">
                {safeText(game.description, 'Descripción no disponible para este juego.')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-vault-border bg-vault-card p-4">
                  <div className="text-xs mb-2 text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>PLATAFORMAS</div>
                  <div className="flex flex-wrap gap-1.5">
                    {platforms.length > 0 ? platforms.map((platform) => (
                      <span key={platform} className="text-xs px-2 py-0.5 border border-vault-border text-vault-cyan font-mono-custom" style={{ fontSize: '0.65rem' }}>
                        {platform}
                      </span>
                    )) : <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.65rem' }}>Sin datos</span>}
                  </div>
                </div>
                <div className="border border-vault-border bg-vault-card p-4">
                  <div className="text-xs mb-2 text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>GÉNEROS</div>
                  <div className="flex flex-wrap gap-1.5">
                    {genres.length > 0 ? genres.map((genre) => (
                      <span key={genre} className="text-xs px-2 py-0.5 border border-vault-primary/30 text-vault-primary">
                        {genre}
                      </span>
                    )) : <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.65rem' }}>Sin datos</span>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'resenas' && (
            <div id="panel-resenas" role="tabpanel" aria-labelledby="tab-resenas" tabIndex={0} className="max-w-2xl space-y-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
              <div className="border border-vault-border bg-vault-card2 px-4 py-3">
                <p className="text-vault-muted font-mono-custom" style={{ fontSize: '0.62rem', lineHeight: 1.7 }}>
                  Reseñas de ejemplo (datos simulados). No están vinculadas a un juego real ni se guardan cambios.
                </p>
              </div>

              {reviews.length > 0 ? reviews.map((review) => {
                const reviewScoreColor = isValidScore(review.score) ? scoreColor(review.score) : undefined;
                return (
                  <article key={review.id ?? review.user} className="border border-vault-border bg-vault-card p-5">
                    <div className="flex items-start justify-between mb-3 gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 flex items-center justify-center font-bold text-sm border border-vault-border bg-vault-primary/10 text-vault-primary font-mono-custom shrink-0"
                          aria-hidden="true"
                        >
                          {safeText(review.avatar, '?')}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-vault-text truncate">{safeText(review.user, 'Usuario')}</div>
                          <div className="text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>
                            {safeText(review.date, 'Fecha no disponible')}
                          </div>
                        </div>
                      </div>
                      <span
                        className="font-bold text-sm px-2 py-1 border font-mono-custom shrink-0"
                        style={reviewScoreColor ? {
                          color: reviewScoreColor,
                          borderColor: reviewScoreColor,
                          background: `color-mix(in srgb, ${reviewScoreColor} 10%, transparent)`,
                        } : { color: '#55556e', borderColor: '#23233a', background: 'transparent' }}
                      >
                        {isValidScore(review.score) ? `${review.score}/10` : '—/10'}
                      </span>
                    </div>
                    <p className="text-sm text-vault-text/80 leading-relaxed mb-3">{safeText(review.text, 'Sin contenido.')}</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={goToLogin}
                        className="text-xs px-2 py-1 border border-vault-border hover:border-vault-cyan hover:text-vault-cyan transition-colors text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                        style={{ fontSize: '0.6rem' }}
                        aria-label="Marcar reseña como útil (requiere inicio de sesión)"
                      >
                        ▲ ÚTIL ({typeof review.helpful === 'number' ? review.helpful : 0})
                      </button>
                    </div>
                  </article>
                );
              }) : (
                <div className="border border-vault-border bg-vault-card p-6 text-vault-muted font-mono-custom" style={{ fontSize: '0.7rem' }}>
                  No hay reseñas de ejemplo disponibles.
                </div>
              )}
            </div>
          )}

          {activeTab === 'relacionados' && (
            <div id="panel-relacionados" role="tabpanel" aria-labelledby="tab-relacionados" tabIndex={0} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
              {related.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {related.map((relatedGame) => (
                    <GameCard key={relatedGame.id} game={relatedGame} />
                  ))}
                </div>
              ) : (
                <div className="border border-vault-border bg-vault-card p-6 text-vault-muted font-mono-custom" style={{ fontSize: '0.7rem' }}>
                  No hay juegos relacionados en el catálogo actual.
                </div>
              )}
            </div>
          )}

          {activeTab === 'estadisticas' && (
            <div id="panel-estadisticas" role="tabpanel" aria-labelledby="tab-estadisticas" tabIndex={0} className="max-w-lg space-y-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
              {[
                { label: 'SCORE MEDIO', value: scoreValue !== null ? scoreValue.toFixed(2) : '—', color: scoreColor(game.score) },
                { label: 'RANKING GLOBAL', value: typeof game.ranked === 'number' ? `#${game.ranked}` : '—', color: '#ffeb3b' },
                { label: 'MIEMBROS', value: formatMembers(game.members), color: '#00e5ff' },
                { label: 'AÑO DE LANZAMIENTO', value: safeText(game.year, '—'), color: '#e040fb' },
              ].map((stat) => (
                <div key={stat.label} className="flex items-center justify-between border-b border-vault-border pb-3 gap-4">
                  <span className="text-vault-muted font-mono-custom" style={{ fontSize: '0.65rem' }}>{stat.label}</span>
                  <span className="font-bold font-mono-custom" style={{ color: stat.color, textShadow: `0 0 8px color-mix(in srgb, ${stat.color} 38%, transparent)` }}>
                    {stat.value}
                  </span>
                </div>
              ))}
              <p className="text-vault-muted font-mono-custom pt-2" style={{ fontSize: '0.58rem', lineHeight: 1.7 }}>
                Estadísticas basadas en los datos simulados del catálogo actual.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GameDetails() {
  const { id } = useParams();
  const game = games.find((item) => String(item.id) === String(id));

  if (!game) {
    return <NotFoundState />;
  }

  return <GameDetailsContent key={game.id} game={game} />;
}

export default GameDetails;
