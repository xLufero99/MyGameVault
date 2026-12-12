import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import { games } from '../../data/games.js';
import GameCard from '../../components/games/GameCard.jsx';
import { ScoreBadge, ScoreBar } from '../../components/ui/ScoreBar.jsx';
import { scoreColor } from '../../utils/score.js';
import { getDiscoverGames } from '../../services/api.js';
import FloatingMusicPlayer from '../../components/ui/FloatingMusicPlayer.jsx';

function SectionTitle({ children }) {
  return (
    <h2
      className="flex items-center gap-2 mb-5 font-pixel text-vault-primary"
      style={{ fontSize: '0.58rem', letterSpacing: '0.1em', textShadow: '0 0 16px rgba(224,64,251,0.7)' }}
    >
      <span className="text-vault-cyan" aria-hidden="true">▶</span>
      {children}
    </h2>
  );
}

function formatMembers(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
  return String(n);
}

function Home({ isLoggedIn = false }) {
  const [liveGames, setLiveGames] = useState([]);

  useEffect(() => {
    getDiscoverGames({ size: 20 })
      .then((data) => setLiveGames(data.items.map((game) => ({
        id: game.external_id,
        title: game.title,
        cover: game.cover,
        genre: game.genres,
        platform: game.platforms,
        developer: 'RAWG',
        year: game.year ?? 0,
        score: game.rating,
        members: 0,
        description: 'Descubre información, géneros y plataformas de este videojuego.',
      }))))
      .catch(() => setLiveGames([]));
  }, []);

  const catalogGames = liveGames.length > 0 ? liveGames : games;
  const featured = catalogGames[0];
  const gridGames = catalogGames.slice(0, 6);
  const top10 = [...catalogGames].sort((a, b) => b.score - a.score).slice(0, 10);
  const topGames = top10;

  if (!featured) return null;

  return (
    <div className="animate-fade relative">
      <FloatingMusicPlayer />
      <section className="relative overflow-hidden scanlines">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${featured.cover})`, filter: 'brightness(0.3) saturate(0.6)' }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-vault-bg via-vault-bg/70 to-transparent" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-t from-vault-bg via-transparent to-transparent" aria-hidden="true" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 py-16 md:py-24">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2 h-2 bg-vault-primary" style={{ boxShadow: '0 0 8px #e040fb' }} aria-hidden="true" />
              <span className="font-mono-custom text-vault-primary" style={{ fontSize: '0.65rem', letterSpacing: '0.12em', textShadow: '0 0 10px rgba(224,64,251,0.7)' }}>
                JUEGO DESTACADO
              </span>
            </div>

            <h1
              className="text-4xl md:text-5xl font-bold mb-3 leading-tight text-vault-text"
              style={{ textShadow: '0 2px 20px rgba(0,0,0,0.8)' }}
            >
              {featured.title}
            </h1>

            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <ScoreBadge score={featured.score} size="sm" />
              <span className="font-mono-custom text-vault-muted" style={{ fontSize: '0.7rem' }}>
                {featured.year}
              </span>
              {featured.genre.slice(0, 2).map((genre) => (
                <span key={genre} className="text-xs px-2 py-0.5 border border-vault-border bg-vault-card2/80 text-vault-muted">
                  {genre}
                </span>
              ))}
              <span className="font-mono-custom text-vault-muted" style={{ fontSize: '0.7rem' }}>
                {formatMembers(featured.members)} miembros
              </span>
            </div>

            <p className="text-sm text-[#a0a0b8] mb-6 leading-relaxed max-w-md">
              {featured.description.slice(0, 160)}...
            </p>

            <div className="flex items-center gap-3 flex-wrap">
              <Link
                to={`/games/${featured.id}`}
                className="inline-flex items-center px-5 py-2.5 font-medium border transition-all duration-200 hover:shadow-primary bg-vault-primary border-vault-primary text-vault-bg font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                style={{ fontSize: '0.7rem', letterSpacing: '0.06em', boxShadow: '0 0 16px rgba(224,64,251,0.4)' }}
              >
                <span aria-hidden="true" className="mr-2">▶</span>VER JUEGO
              </Link>
              <Link
                to={`/games/${featured.id}`}
                className="inline-flex items-center px-5 py-2.5 border border-vault-border text-vault-muted hover:border-vault-cyan hover:text-vault-cyan transition-all duration-200 font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}
              >
                + AÑADIR A LISTA
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-10">

          <div>
            <section className="mb-10">
              <SectionTitle>LANZAMIENTOS RECIENTES</SectionTitle>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {gridGames.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>

            <section className="mb-10">
              <SectionTitle>MEJOR VALORADOS</SectionTitle>
              <div className="space-y-2">
                {topGames.slice(0, 5).map((game, index) => (
                  <Link
                    key={game.id}
                    to={`/games/${game.id}`}
                    className="group w-full flex items-center gap-4 p-3 border border-vault-border bg-vault-card hover:border-vault-primary hover:shadow-card-hover transition-all duration-200 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                  >
                    <span
                      className="w-8 text-center font-bold shrink-0 font-pixel"
                      style={{
                        fontSize: '0.55rem',
                        color: index === 0 ? '#ffeb3b' : index === 1 ? '#c0c0c0' : index === 2 ? '#cd7f32' : '#55556e',
                        textShadow: index < 3 ? '0 0 8px currentColor' : 'none',
                      }}
                    >
                      #{index + 1}
                    </span>
                    <img
                      src={game.cover}
                      alt={`Portada de ${game.title}`}
                      className="w-10 h-14 object-cover shrink-0 border border-vault-border"
                      loading="lazy"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-vault-text truncate mb-1 group-hover:text-vault-primary transition-colors">
                        {game.title}
                      </div>
                      <div className="text-xs text-vault-muted font-mono-custom">
                        {game.year} · {game.developer}
                      </div>
                    </div>
                    <div className="shrink-0 w-32">
                      <ScoreBar score={game.score} size="sm" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            <section>
              <SectionTitle>EXPLORAR POR GÉNERO</SectionTitle>
              <div className="flex gap-2 flex-wrap">
                {['Action RPG', 'Metroidvania', 'Roguelike', 'Survival Horror', 'JRPG', 'Platformer', 'Simulation', 'Strategy', 'Open World', 'Visual Novel'].map((genre) => (
                  <Link
                    key={genre}
                    to={`/games?genre=${encodeURIComponent(genre)}`}
                    className="px-3 py-2 border border-vault-border bg-vault-card hover:border-vault-cyan hover:text-vault-cyan transition-all duration-200 text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    style={{ fontSize: '0.65rem', letterSpacing: '0.04em' }}
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <div className="border border-vault-border bg-vault-card p-4">
              <SectionTitle>TOP RANKINGS</SectionTitle>
              <div className="space-y-1">
                {top10.map((game, index) => (
                  <Link
                    key={game.id}
                    to={`/games/${game.id}`}
                    className="w-full flex items-center gap-3 py-2 px-2 hover:bg-vault-card2 transition-colors border-b border-vault-border last:border-b-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                  >
                    <span
                      className="w-5 text-center shrink-0 font-mono-custom"
                      style={{
                        fontSize: '0.65rem',
                        color: index === 0 ? '#ffeb3b' : index < 3 ? '#c0c0c0' : '#55556e',
                      }}
                    >
                      {index + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-vault-text truncate font-medium">{game.title}</div>
                    </div>
                    <span
                      className="text-xs font-bold shrink-0 font-mono-custom"
                      style={{ color: scoreColor(game.score) }}
                    >
                      {typeof game.score === 'number' ? game.score.toFixed(1) : '—'}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="border border-vault-border bg-vault-card p-4">
              <SectionTitle>ESTADÍSTICAS GLOBALES</SectionTitle>
              <div className="space-y-3">
                {[
                  { label: 'JUEGOS EN BD', value: '48,293', color: '#e040fb' },
                  { label: 'USUARIOS ACTIVOS', value: '1.2M', color: '#00e5ff' },
                  { label: 'RESEÑAS HOY', value: '3,847', color: '#69ff47' },
                  { label: 'RESEÑAS TOTALES', value: '9.4M', color: '#ffeb3b' },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-center justify-between gap-4">
                    <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>
                      {stat.label}
                    </span>
                    <span
                      className="font-bold text-sm font-mono-custom"
                      style={{ color: stat.color, textShadow: `0 0 8px ${stat.color}60` }}
                    >
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {!isLoggedIn && (
              <div className="border border-vault-primary p-4 bg-vault-card" style={{ boxShadow: '0 0 16px rgba(224,64,251,0.15)' }}>
                <p
                  className="text-xs mb-3 text-center font-pixel text-vault-primary"
                  style={{ fontSize: '0.55rem', lineHeight: 1.8 }}
                >
                  ¿NUEVO POR AQUÍ?
                </p>
                <p className="text-xs text-vault-muted text-center mb-4" style={{ lineHeight: 1.6 }}>
                  Crea una cuenta para hacer listas, calificar juegos y recibir recomendaciones personalizadas.
                </p>
                <Link
                  to="/login"
                  className="block w-full py-2 text-center font-medium transition-all bg-vault-primary text-vault-bg font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                  style={{ fontSize: '0.65rem', letterSpacing: '0.08em', boxShadow: '0 0 12px rgba(224,64,251,0.4)' }}
                >
                  <span aria-hidden="true" className="mr-2">▶</span>NUEVA PARTIDA
                </Link>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

export default Home;
