import { useState } from 'react';
import { Link } from 'react-router';
import { games, userProfile } from '../../data/games.js';
import { ScoreBadge } from '../../components/ui/ScoreBar.jsx';

const ACTIVITY = [
  { type: 'completed', game: 'Hades', score: 9, date: 'hace 2 días' },
  { type: 'review', game: 'Elden Ring', score: 9, date: 'hace 5 días' },
  { type: 'playing', game: 'Hollow Knight', score: null, date: 'hace 1 semana' },
  { type: 'planned', game: 'Dead Space', score: null, date: 'hace 2 semanas' },
  { type: 'completed', game: 'The Witcher 3', score: 10, date: 'hace 3 semanas' },
];

const STATUS_META = {
  completed: { label: 'COMPLETÓ', color: 'var(--px-green)', text: 'text-vault-green' },
  review: { label: 'RESEÑÓ', color: 'var(--px-cyan)', text: 'text-vault-cyan' },
  playing: { label: 'EMPEZÓ A JUGAR', color: 'var(--px-cyan)', text: 'text-vault-cyan' },
  planned: { label: 'AÑADIÓ A LA LISTA', color: 'var(--px-primary)', text: 'text-vault-primary' },
  dropped: { label: 'ABANDONÓ', color: 'var(--px-red)', text: 'text-vault-red' },
};

const VALID_STATUSES = new Set(['playing', 'completed', 'paused', 'planned', 'dropped']);

function safeText(value, fallback = 'Sin información') {
  if (typeof value === 'string' && value.trim() !== '') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function CoverImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false);
  if (!hasText(src) || failed) {
    return (
      <div className={`${className} bg-vault-card2 border-b border-vault-border flex items-center justify-center text-vault-muted font-pixel`} aria-label={alt} role="img">
        <span className="text-[0.7rem]">?</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function Profile() {
  const libraryGames = games.filter((game) => VALID_STATUSES.has(game.status));
  const counts = { playing: 0, completed: 0, paused: 0, planned: 0, dropped: 0 };
  libraryGames.forEach((game) => {
    counts[game.status] += 1;
  });
  const total = libraryGames.length;
  const libraryPreview = libraryGames.slice(0, 5);
  const achievements = Array.isArray(userProfile?.achievements) ? userProfile.achievements : [];
  const favoriteGenres = Array.isArray(userProfile?.favoriteGenres) ? userProfile.favoriteGenres : [];
  const hasLevel = Number.isFinite(userProfile?.level);

  const statItems = [
    { label: 'TOTAL', value: total, color: 'text-vault-text', glow: '[text-shadow:0_0_10px_rgba(232,232,240,0.2)]' },
    { label: 'JUGANDO', value: counts.playing, color: 'text-vault-cyan', glow: '[text-shadow:0_0_10px_rgba(0,229,255,0.35)]' },
    { label: 'COMPLETADO', value: counts.completed, color: 'text-vault-green', glow: '[text-shadow:0_0_10px_rgba(105,255,71,0.35)]' },
    { label: 'PAUSADO', value: counts.paused, color: 'text-vault-yellow', glow: '[text-shadow:0_0_10px_rgba(255,235,59,0.35)]' },
    { label: 'PENDIENTE', value: counts.planned, color: 'text-vault-primary', glow: '[text-shadow:0_0_10px_rgba(224,64,251,0.35)]' },
    { label: 'ABANDONADO', value: counts.dropped, color: 'text-vault-red', glow: '[text-shadow:0_0_10px_rgba(255,71,87,0.35)]' },
  ];

  const genreCounts = new Map();
  libraryGames.forEach((game) => {
    const seen = new Set();
    const genres = Array.isArray(game.genre) ? game.genre : [];
    genres.forEach((genre) => {
      if (!hasText(genre) || seen.has(genre)) return;
      seen.add(genre);
      genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
    });
  });
  const genreBreakdown = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
    .map(([genre, count]) => ({
      genre,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    }));

  return (
    <div className="animate-fade">
      <section className="relative overflow-hidden border-b border-vault-border">
        <div className="absolute inset-0">
          {hasText(userProfile?.banner) ? (
            <img
              src={userProfile.banner}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover"
              style={{ filter: 'brightness(0.45) saturate(0.55)' }}
              loading="eager"
            />
          ) : (
            <div className="w-full h-full bg-vault-card2" aria-hidden="true" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-vault-bg via-vault-bg/55 to-vault-bg/10" />
          <div className="absolute inset-0 bg-gradient-to-r from-vault-bg/70 via-vault-bg/20 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 lg:pt-16 pb-6 sm:pb-8">
          <p className="text-vault-muted font-mono-custom mb-6 text-[0.72rem] sm:text-xs leading-relaxed max-w-2xl">
            Perfil de ejemplo (datos simulados). No hay sesión real ni cambios guardados.
          </p>

          <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6">
            <div
              className="w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 shrink-0 border-2 border-vault-primary bg-vault-card/80 flex items-center justify-center text-vault-primary font-mono-custom font-bold text-3xl sm:text-4xl shadow-[0_0_20px_rgba(224,64,251,0.28)]"
              aria-label={`Avatar de ${safeText(userProfile?.username, 'usuario')}`}
            >
              <span aria-hidden="true">{safeText(userProfile?.avatar, '?')}</span>
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-mono-custom font-bold text-vault-text text-2xl sm:text-3xl lg:text-[2rem] leading-tight break-words">
                  {safeText(userProfile?.username, 'Usuario')}
                </h1>
                {hasLevel && (
                  <span className="px-2.5 py-1 border border-vault-yellow text-vault-yellow bg-vault-yellow/10 font-pixel text-[0.62rem] sm:text-[0.72rem] tracking-[0.06em] shadow-[0_0_8px_rgba(255,235,59,0.2)]">
                    LVL {userProfile.level}
                  </span>
                )}
              </div>
              <p className="mt-3 text-vault-muted font-mono-custom text-xs sm:text-[0.8rem] leading-relaxed break-words">
                Miembro desde {safeText(userProfile?.joinDate, 'fecha no disponible')}
                {favoriteGenres.length > 0 ? ` · Gustos declarados: ${favoriteGenres.join(' / ')}` : ''}
              </p>
            </div>

            <div className="sm:pb-2">
              <button
                type="button"
                disabled
                title="Edición no disponible en esta demo visual"
                className="px-4 py-2.5 text-[0.72rem] sm:text-[0.82rem] border border-vault-border text-vault-muted/60 cursor-not-allowed font-mono-custom tracking-[0.04em]"
                aria-label="Editar perfil (no disponible en demo)"
              >
                EDITAR PERFIL
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <section aria-labelledby="profile-stats" className="mb-8 sm:mb-10">
          <h2 id="profile-stats" className="sr-only">Estadísticas de biblioteca</h2>
          <p className="text-vault-muted font-mono-custom text-[0.68rem] sm:text-xs mb-3 leading-relaxed">
            Estadísticas calculadas desde la biblioteca simulada (estados válidos).
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px border border-vault-border overflow-hidden">
            {statItems.map((stat) => (
              <div key={stat.label} className="bg-vault-card px-3 py-4 sm:px-4 sm:py-5 text-center min-w-0">
                <div className={`font-bold font-mono-custom text-2xl sm:text-[1.75rem] lg:text-[1.9rem] leading-none ${stat.color} ${stat.glow}`}>
                  {stat.value.toLocaleString('es-ES')}
                </div>
                <div className="text-vault-muted font-pixel mt-2 text-[0.58rem] sm:text-[0.68rem] tracking-[0.06em] leading-snug break-words">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8 lg:gap-10">
          <div className="space-y-8 sm:space-y-10 min-w-0">
            <section aria-labelledby="recent-activity">
              <div className="mb-4 sm:mb-5">
                <p className="text-vault-cyan font-mono-custom text-[0.68rem] sm:text-xs tracking-[0.08em] mb-2">&gt; REGISTRO</p>
                <h2 id="recent-activity" className="font-pixel text-vault-primary glow-primary text-[0.82rem] sm:text-[0.92rem] tracking-[0.08em] leading-relaxed">
                  ACTIVIDAD DE EJEMPLO
                </h2>
                <p className="mt-2 text-vault-muted font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed max-w-2xl">
                  Muestra visual fija. No representa historial real ni se deriva de la biblioteca.
                </p>
              </div>
              <div className="space-y-3">
                {ACTIVITY.map((item) => {
                  const meta = STATUS_META[item.type] ?? { label: 'ACTIVIDAD', color: 'var(--px-muted)', text: 'text-vault-muted' };
                  const game = games.find((entry) => entry.title === item.game);
                  return (
                    <div key={`${item.type}-${item.game}-${item.date}`} className="flex items-stretch gap-4 border border-vault-border bg-vault-card p-4 hover:border-vault-primary/40 transition-colors min-w-0">
                      <div className="w-1.5 shrink-0" style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }} aria-hidden="true" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm sm:text-[0.95rem] text-vault-text leading-relaxed break-words">
                          <span className={`${meta.text} font-mono-custom text-[0.68rem] sm:text-xs tracking-[0.04em]`}>
                            {meta.label}
                          </span>{' '}
                          {game ? (
                            <Link
                              to={`/games/${game.id}`}
                              className="font-semibold hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                            >
                              {item.game}
                            </Link>
                          ) : (
                            <span className="font-semibold">{item.game}</span>
                          )}
                        </div>
                        <p className="text-vault-muted font-mono-custom mt-1.5 text-[0.68rem] sm:text-xs">
                          {item.date}
                        </p>
                      </div>
                      {typeof item.score === 'number' && (
                        <div className="shrink-0 self-center">
                          <ScoreBadge score={item.score} size="sm" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="library-games">
              <div className="mb-4 sm:mb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <p className="text-vault-primary font-mono-custom text-[0.68rem] sm:text-xs tracking-[0.08em] mb-2">&gt; BIBLIOTECA</p>
                  <h2 id="library-games" className="font-pixel text-vault-cyan text-[0.82rem] sm:text-[0.92rem] tracking-[0.08em] leading-relaxed [text-shadow:0_0_14px_rgba(0,229,255,0.45)]">
                    JUEGOS DE MI BIBLIOTECA
                  </h2>
                  <p className="mt-2 text-vault-muted font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed">
                    Selección de juegos con estado válido en la biblioteca simulada.
                  </p>
                </div>
                <Link
                  to="/vault"
                  className="text-vault-primary font-mono-custom text-[0.72rem] sm:text-xs hover:text-vault-cyan transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                >
                  VER MI VAULT &gt;
                </Link>
              </div>
              {libraryPreview.length === 0 ? (
                <div className="border border-vault-border bg-vault-card p-6 text-center">
                  <p className="text-vault-muted font-mono-custom text-sm">No hay juegos con estado válido en la biblioteca.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                  {libraryPreview.map((game) => (
                    <Link
                      key={game.id}
                      to={`/games/${game.id}`}
                      className="group border border-vault-border hover:border-vault-primary transition-all overflow-hidden bg-vault-card min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    >
                      <div className="relative overflow-hidden">
                        <CoverImage
                          src={game.cover}
                          alt={`Portada de ${safeText(game.title, 'juego')}`}
                          className="w-full aspect-[3/4] object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-vault-bg to-transparent" aria-hidden="true" />
                      </div>
                      <div className="p-2.5 sm:p-3">
                        <p className="text-xs sm:text-sm text-vault-text font-medium leading-snug break-words">{safeText(game.title, 'Juego sin título')}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="space-y-6 sm:space-y-8 min-w-0">
            <section aria-labelledby="achievements">
              <div className="mb-4 sm:mb-5">
                <p className="text-vault-primary font-mono-custom text-[0.68rem] sm:text-xs tracking-[0.08em] mb-2">&gt; VISTA PREVIA</p>
                <h2 id="achievements" className="font-pixel text-vault-yellow text-[0.82rem] sm:text-[0.92rem] tracking-[0.08em] leading-relaxed [text-shadow:0_0_14px_rgba(255,235,59,0.35)]">
                  LOGROS
                </h2>
                <p className="mt-2 text-vault-muted font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed">
                  Ejemplo visual de una función futura. No hay progreso ni desbloqueos reales.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {achievements.map((achievement) => {
                  const earned = Boolean(achievement.earned);
                  return (
                    <div
                      key={achievement.id ?? achievement.name}
                      className={`border bg-vault-card p-3 sm:p-4 flex flex-col items-center gap-2.5 text-center min-w-0 overflow-hidden min-h-[112px] justify-center ${earned ? 'border-vault-yellow/35 shadow-[0_0_10px_rgba(255,235,59,0.08)]' : 'border-vault-border opacity-45'}`}
                    >
                      <div className="text-2xl sm:text-[1.7rem] leading-none" aria-hidden="true">{safeText(achievement.icon, '★')}</div>
                      <div className={`w-full max-w-full px-1 font-pixel text-[0.54rem] sm:text-[0.64rem] leading-[1.9] tracking-[0.03em] break-words [overflow-wrap:anywhere] ${earned ? 'text-vault-yellow' : 'text-vault-muted'}`}>
                        {safeText(achievement.name, 'Logro')}
                      </div>
                      <span className="sr-only">{earned ? 'Marcado como ejemplo desbloqueado' : 'Marcado como ejemplo bloqueado'}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="genre-breakdown" className="border border-vault-border bg-vault-card p-4 sm:p-5">
              <div className="mb-4">
                <p className="text-vault-cyan font-mono-custom text-[0.68rem] sm:text-xs tracking-[0.08em] mb-2">&gt; BIBLIOTECA</p>
                <h2 id="genre-breakdown" className="font-pixel text-vault-primary text-[0.72rem] sm:text-[0.82rem] tracking-[0.08em] leading-relaxed">
                  GÉNEROS DE MI BIBLIOTECA
                </h2>
                <p className="mt-2 text-vault-muted font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed">
                  Calculado sobre {total} {total === 1 ? 'juego' : 'juegos'} con estado válido. Un juego puede sumar en varios géneros.
                </p>
              </div>
              {genreBreakdown.length === 0 ? (
                <p className="text-vault-muted font-mono-custom text-sm">No hay géneros para mostrar.</p>
              ) : (
                <div className="space-y-3">
                  {genreBreakdown.map((item) => (
                    <div key={item.genre} className="min-w-0">
                      <div className="flex items-baseline justify-between gap-3 mb-1.5">
                        <span className="text-xs sm:text-sm text-vault-text/85 break-words">{item.genre}</span>
                        <span className="text-[0.68rem] sm:text-xs text-vault-muted font-mono-custom shrink-0">{item.count} ({item.pct}%)</span>
                      </div>
                      <div className="h-2 bg-vault-card2 border border-vault-border" aria-hidden="true">
                        <div
                          className="h-full bg-vault-primary shadow-[0_0_6px_rgba(224,64,251,0.55)]"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                      <span className="sr-only">{item.genre}: {item.count} de {total} juegos ({item.pct}%)</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;
