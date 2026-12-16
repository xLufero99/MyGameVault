import { useState } from 'react';
import { Link } from 'react-router';
import { ScoreBadge } from '../ui/ScoreBar.jsx';
import { getOptimizedRawgImage } from '../../utils/images.js';

const STATUS_COLORS = {
  playing: 'var(--px-cyan)',
  completed: 'var(--px-green)',
  paused: 'var(--px-yellow)',
  dropped: 'var(--px-red)',
  planned: 'var(--px-primary)',
};

const STATUS_LABELS = {
  playing: 'Jugando',
  completed: 'Completado',
  paused: 'Pausado',
  dropped: 'Abandonado',
  planned: 'Planeado',
};

function CoverFallback({ title }) {
  const initial = title ? title.charAt(0).toUpperCase() : '?';

  return (
    <div className="w-full aspect-[3/4] bg-vault-card2 flex items-center justify-center">
      <span className="font-pixel text-vault-muted text-lg" aria-hidden="true">
        {initial}
      </span>
    </div>
  );
}

export default function GameCard({ game, showStatus = true, priority = false, scoreMax = 10 }) {
  const [imageError, setImageError] = useState(false);

  if (!game) return null;

  const title = game.title || 'Juego sin título';
  const year = game.year ?? null;
  const genre = Array.isArray(game.genre) && game.genre.length > 0 ? game.genre[0] : null;
  const status = typeof game.status === 'string' ? game.status : null;
  const statusColor = status ? STATUS_COLORS[status] : null;
  const statusLabel = status ? (STATUS_LABELS[status] || status) : null;
  const hasCover = typeof game.cover === 'string' && game.cover.trim() !== '' && !imageError;
  const gameId = game.id ?? '';
  const gameLink = `/games/${gameId}`;

  return (
    <Link
      to={gameLink}
      className="group block border border-vault-border bg-vault-card hover:border-vault-primary transition-all duration-200 hover:shadow-card-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
    >
      <div className="relative overflow-hidden bg-vault-card2">
        {hasCover ? (
          <img
            src={getOptimizedRawgImage(game.cover)}
            alt={`Portada de ${title}`}
            className="w-full aspect-[3/4] object-cover group-hover:scale-105 transition-transform duration-[400ms]"
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
            width="420"
            height="560"
            onError={(event) => {
              if (!event.currentTarget.dataset.original && game.cover) {
                event.currentTarget.dataset.original = 'true';
                event.currentTarget.src = game.cover;
                return;
              }
              setImageError(true);
            }}
          />
        ) : (
          <CoverFallback title={title} />
        )}

        <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-vault-bg to-transparent" aria-hidden="true" />

        <div className="absolute top-2 right-2">
          <ScoreBadge score={game.score} size="xs" maxScore={scoreMax} />
        </div>

        {showStatus && status && statusColor && (
          <div className="absolute top-2 left-2">
            <span
              className="block w-2 h-2"
              style={{ background: statusColor, boxShadow: `0 0 6px ${statusColor}` }}
              aria-hidden="true"
            />
            <span className="sr-only">Estado: {statusLabel}</span>
          </div>
        )}
      </div>

      <div className="p-3">
        <h3 className="font-semibold text-sm leading-tight mb-1.5 text-vault-text group-hover:text-vault-primary transition-colors line-clamp-2">
          {title}
        </h3>
        <div className="flex items-center gap-1.5 flex-wrap">
          {year !== null && year !== undefined && (
            <span className="text-xs text-vault-muted font-mono-custom">
              {year}
            </span>
          )}
          {genre && (
            <span className="text-xs px-1.5 py-0.5 border border-vault-border bg-vault-card2 text-vault-muted">
              {genre}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
