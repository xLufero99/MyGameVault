import { Link, useSearchParams } from 'react-router';
import GameCard from '../../components/games/GameCard.jsx';
import { ScoreBadge } from '../../components/ui/ScoreBar.jsx';
import { useEffect, useState } from 'react';
import { getDiscoverGames } from '../../services/api.js';
import { getOptimizedRawgImage } from '../../utils/images.js';

const SORT_OPTIONS = [
  { value: 'score', label: 'SCORE' },
  { value: 'year', label: 'AÑO' },
  { value: 'members', label: 'MIEMBROS' },
  { value: 'title', label: 'TÍTULO' },
];

const GENRE_OPTIONS = ['Action', 'Adventure', 'Indie', 'Platformer', 'Puzzle', 'RPG', 'Shooter', 'Strategy'];
const PLATFORM_OPTIONS = ['Android', 'iOS', 'PC', 'Linux', 'macOS', 'Nintendo Switch', 'PlayStation 4', 'PlayStation 5', 'Xbox One', 'Xbox Series'];
const discoverCache = new Map();

function getParam(searchParams, key) {
  const value = searchParams.get(key);
  return value ? value : '';
}

function Games() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [catalogMeta, setCatalogMeta] = useState({ total: 0, page: 1, pages: 1 });

  const query = getParam(searchParams, 'search');
  const pageParam = Number(getParam(searchParams, 'page') || '1');
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const genreParam = getParam(searchParams, 'genre');
  const platformParam = getParam(searchParams, 'platform');
  // El año solo se aplica cuando el usuario lo selecciona manualmente.
  const selectedYearParam = getParam(searchParams, 'year');
  const yearParam = selectedYearParam;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const cacheKey = JSON.stringify({ query, page, genreParam, platformParam, yearParam });
    const cached = discoverCache.get(cacheKey);

    if (cached) {
      setCatalogMeta(cached.meta);
      setGames(cached.games);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setLoadError('');
    const timer = window.setTimeout(() => {
      const currentYear = new Date().getFullYear();
      const requests = query.trim()
        ? [{ page, year: yearParam }]
        : [currentYear, currentYear - 1, currentYear - 2].map((year) => ({ page: 1, year: String(year) }));
      Promise.all(requests.map(({ page: requestedPage, year: requestedYear }) => getDiscoverGames({
        search: query,
        page: requestedPage,
        size: 40,
        genre: genreParam,
        platform: platformParam,
        year: requestedYear,
        // RAWG ordena búsquedas por relevancia y cada año por mejor rating.
        ordering: query.trim() ? '' : '-rating',
        signal: controller.signal,
      })))
        .then((responses) => {
          if (!active) return;
          const data = responses[0];
          const meta = { total: data.total ?? 0, page: data.page ?? page, pages: Math.max(1, Math.ceil((data.total ?? 0) / (data.size ?? 20))) };
          const nextGames = responses.flatMap((response) => response.items).map((game) => ({
            id: game.external_id,
            title: game.title,
            cover: game.cover,
            genre: game.genres,
            platform: game.platforms,
            developer: 'RAWG',
            year: game.year ?? 0,
            score: game.rating,
          ratingsCount: game.ratings_count || game.added || 0,
            members: 0,
          }));
          discoverCache.set(cacheKey, { meta, games: nextGames });
          setCatalogMeta(meta);
          setGames(nextGames);
        })
        .catch((reason) => {
          if (active && reason.name !== 'AbortError') setLoadError(reason.message);
        })
        .finally(() => active && setLoading(false));
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, page, genreParam, platformParam, yearParam]);

  const ALL_GENRES = GENRE_OPTIONS;
  const ALL_PLATFORMS = PLATFORM_OPTIONS;
  const ALL_YEARS = [...new Set(games.map((game) => game.year).filter(Boolean))].sort((a, b) => b - a);
  const selectedGenre = ALL_GENRES.includes(genreParam) ? genreParam : '';
  const selectedPlatform = ALL_PLATFORMS.includes(platformParam) ? platformParam : '';
  const yearNumber = Number(yearParam);
  const hasYearFilter = yearParam !== '' && Number.isFinite(yearNumber) && ALL_YEARS.includes(yearNumber);
  const sortParam = getParam(searchParams, 'sort');
  const sortBy = SORT_OPTIONS.some((option) => option.value === sortParam) ? sortParam : 'score';

  const minScoreRaw = getParam(searchParams, 'minScore');
  const minScoreNumber = Number(minScoreRaw);
  const minScore = Number.isFinite(minScoreNumber) && minScoreNumber >= 0 && minScoreNumber <= 10 ? minScoreNumber : 0;

  const viewParam = getParam(searchParams, 'view');
  const viewMode = viewParam === 'list' ? 'list' : 'grid';

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGames = games.filter((game) => {
    if (!normalizedQuery && game.score < 3) return false;
    if (game.score < minScore) return false;
    return true;
  });

  const results = [...filteredGames].sort((a, b) => {
    if (sortBy === 'popular') return 0;
    if (sortBy === 'score') return b.score - a.score;
    if (sortBy === 'year') return b.year - a.year;
    if (sortBy === 'members') return b.members - a.members;
    return a.title.localeCompare(b.title);
  }).slice(0, 24);

  function updateParams(changes, options) {
    const next = new URLSearchParams(searchParams);

    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === null || value === undefined) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });

    setSearchParams(next, options);
  }

  function handleSearchChange(event) {
    updateParams({ search: event.target.value }, { replace: true });
  }

  function toggleFilter(key, value) {
    const current = getParam(searchParams, key);
    updateParams({ [key]: current === value ? '' : value });
  }

  function handleYearChange(event) {
    updateParams({ year: event.target.value });
  }

  function handleSortChange(event) {
    const value = event.target.value;
    updateParams({ sort: value === 'score' ? '' : value });
  }

  function handleMinScoreChange(event) {
    const value = Number(event.target.value);
    updateParams({ minScore: value === 0 ? '' : String(value) }, { replace: true });
  }

  function handleViewChange(mode) {
    updateParams({ view: mode === 'grid' ? '' : mode });
  }

  function clearFilters() {
    setSearchParams({}, { replace: true });
  }

  function changePage(nextPage) {
    const boundedPage = Math.max(1, Math.min(nextPage, catalogMeta.pages));
    updateParams({ page: boundedPage === 1 ? '' : String(boundedPage) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const hasActiveFilters = normalizedQuery !== '' || selectedGenre !== '' || selectedPlatform !== '' || hasYearFilter || minScore > 0 || sortBy !== 'score' || viewMode !== 'grid';

  return (
    <div className="animate-fade max-w-7xl mx-auto px-4 py-10">
      <h1 className="sr-only">Catálogo de juegos</h1>
      {loading && games.length === 0 && (
        <div className="mb-8 border border-vault-primary bg-vault-card p-6 text-center shadow-card-hover" role="status" aria-live="polite">
          <div className="mb-3 font-pixel text-vault-primary" style={{ fontSize: '0.8rem', letterSpacing: '0.1em' }}>
            &gt; SINCRONIZANDO ÚLTIMOS DATOS...
          </div>
          <div className="mx-auto h-2 max-w-md overflow-hidden border border-vault-border bg-vault-card2" aria-hidden="true">
            <div className="h-full w-1/3 animate-pulse bg-vault-primary shadow-[0_0_10px_var(--px-primary)]" />
          </div>
          <p className="mt-3 text-xs text-vault-muted font-mono-custom">CONSULTANDO EL CATÁLOGO DE JUEGOS</p>
        </div>
      )}
      {loading && games.length > 0 && (
        <p className="mb-6 text-vault-muted font-mono-custom" role="status" aria-live="polite">
          &gt; ACTUALIZANDO CATÁLOGO...
        </p>
      )}
      {loadError && (
        <p className="mb-6 border border-vault-red p-4 text-vault-red font-mono-custom">
          ERROR AL CARGAR EL CATÁLOGO: {loadError}
        </p>
      )}
      <div className="mb-8">
        <div className="relative">
          <span
            className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-vault-primary font-mono-custom"
            aria-hidden="true"
          >
            &gt;
          </span>
          <input
            type="text"
            value={query}
            onChange={handleSearchChange}
            placeholder="BUSCAR JUEGOS..."
            aria-label="Buscar juegos por título"
            className="w-full bg-vault-card border border-vault-border pl-10 pr-10 py-4 text-vault-text outline-none focus:border-vault-primary transition-colors font-mono-custom placeholder:text-vault-muted"
            style={{ fontSize: '0.8rem', letterSpacing: '0.04em' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => updateParams({ search: '' }, { replace: true })}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-sm hover:text-vault-red transition-colors text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              aria-label="Limpiar búsqueda"
            >
              X
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-8">
        <aside className="space-y-5">
          <div>
            <div className="text-xs mb-2 font-pixel text-vault-primary" style={{ fontSize: '0.55rem', letterSpacing: '0.08em' }}>
              <span aria-hidden="true">&gt; </span>GÉNERO
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => updateParams({ genre: '' })}
                className={`w-full text-left text-xs px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                  !selectedGenre
                    ? 'border-vault-primary text-vault-primary bg-vault-primary/10'
                    : 'border-vault-border text-vault-muted bg-transparent'
                }`}
                style={{ fontSize: '0.65rem' }}
                aria-pressed={!selectedGenre}
              >
                {!selectedGenre && <span aria-hidden="true">&gt; </span>}TODOS
              </button>
              {ALL_GENRES.map((genre) => {
                const active = selectedGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleFilter('genre', genre)}
                    className={`w-full text-left text-xs px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                      active
                        ? 'border-vault-primary text-vault-primary bg-vault-primary/10'
                        : 'border-vault-border text-vault-muted bg-transparent'
                    }`}
                    style={{ fontSize: '0.65rem' }}
                    aria-pressed={active}
                  >
                    {active && <span aria-hidden="true">&gt; </span>}{genre}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs mb-2 font-pixel text-vault-cyan" style={{ fontSize: '0.55rem', letterSpacing: '0.08em' }}>
              <span aria-hidden="true">&gt; </span>PLATAFORMA
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => updateParams({ platform: '' })}
                className={`w-full text-left text-xs px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                  !selectedPlatform
                    ? 'border-vault-cyan text-vault-cyan bg-vault-cyan/10'
                    : 'border-vault-border text-vault-muted bg-transparent'
                }`}
                style={{ fontSize: '0.65rem' }}
                aria-pressed={!selectedPlatform}
              >
                {!selectedPlatform && <span aria-hidden="true">&gt; </span>}TODAS
              </button>
              {ALL_PLATFORMS.map((platform) => {
                const active = selectedPlatform === platform;
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => toggleFilter('platform', platform)}
                    className={`w-full text-left text-xs px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                      active
                        ? 'border-vault-cyan text-vault-cyan bg-vault-cyan/10'
                        : 'border-vault-border text-vault-muted bg-transparent'
                    }`}
                    style={{ fontSize: '0.65rem' }}
                    aria-pressed={active}
                  >
                    {active && <span aria-hidden="true">&gt; </span>}{platform}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs mb-2 font-pixel text-vault-yellow" style={{ fontSize: '0.55rem', letterSpacing: '0.08em' }} htmlFor="year-filter">
              <span aria-hidden="true">&gt; </span>AÑO
            </label>
            <select
              id="year-filter"
              value={hasYearFilter ? String(yearNumber) : ''}
              onChange={handleYearChange}
              className="w-full bg-vault-card2 border border-vault-border px-3 py-2 text-vault-text outline-none focus:border-vault-primary font-mono-custom"
              style={{ fontSize: '0.65rem' }}
            >
              <option value="">TODOS</option>
              {ALL_YEARS.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs mb-2 font-pixel text-vault-green" style={{ fontSize: '0.55rem', letterSpacing: '0.08em' }} htmlFor="score-filter">
              <span aria-hidden="true">&gt; </span>SCORE MÍNIMO: {minScore.toFixed(0)}
            </label>
            <input
              id="score-filter"
              type="range"
              min={0}
              max={10}
              step={1}
              value={minScore}
              onChange={handleMinScoreChange}
              className="w-full accent-vault-primary"
              style={{ cursor: 'pointer' }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>0</span>
              <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>10</span>
            </div>
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="w-full py-2 text-xs border border-vault-border hover:border-vault-red hover:text-vault-red transition-all text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            style={{ fontSize: '0.65rem' }}
          >
            X LIMPIAR FILTROS
          </button>
        </aside>

        <div>
          <div className="flex items-center justify-between mb-5 border-b border-vault-border pb-4 gap-4 flex-wrap">
            <div className="text-sm text-vault-text font-mono-custom" style={{ fontSize: '0.7rem' }}>
              <span className="text-vault-primary">{catalogMeta.total}</span> JUEGOS ENCONTRADOS
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }} htmlFor="sort-filter">
                  ORDENAR:
                </label>
                <select
                  id="sort-filter"
                  value={sortBy}
                  onChange={handleSortChange}
                  className="bg-vault-card2 border border-vault-border px-2 py-1 text-xs outline-none text-vault-text font-mono-custom focus:border-vault-primary"
                  style={{ fontSize: '0.65rem' }}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex border border-vault-border">
                <button
                  type="button"
                  onClick={() => handleViewChange('grid')}
                  className={`px-3 py-1.5 text-xs transition-colors font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                    viewMode === 'grid' ? 'bg-vault-primary text-vault-bg' : 'bg-transparent text-vault-muted'
                  }`}
                  style={{ fontSize: '0.6rem' }}
                  aria-pressed={viewMode === 'grid'}
                  aria-label="Vista en cuadrícula"
                >
                  [ ]
                </button>
                <button
                  type="button"
                  onClick={() => handleViewChange('list')}
                  className={`px-3 py-1.5 text-xs transition-colors font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                    viewMode === 'list' ? 'bg-vault-primary text-vault-bg' : 'bg-transparent text-vault-muted'
                  }`}
                  style={{ fontSize: '0.6rem' }}
                  aria-pressed={viewMode === 'list'}
                  aria-label="Vista en lista"
                >
                  ≡
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'grid' && results.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {results.map((game, index) => (
                  <GameCard key={game.id} game={game} priority={index < 12} scoreMax={5} />
              ))}
            </div>
          )}

          {viewMode === 'list' && results.length > 0 && (
            <div className="space-y-2">
              {results.map((game, index) => (
                <Link
                  key={game.id}
                  to={`/games/${game.id}`}
                  className="w-full flex items-center gap-4 p-3 border border-vault-border bg-vault-card hover:border-vault-primary hover:shadow-card-hover transition-all text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                >
                  <span className="w-6 text-xs text-right shrink-0 text-vault-muted font-mono-custom" style={{ fontSize: '0.65rem' }}>
                    {index + 1}
                  </span>
                  <img src={getOptimizedRawgImage(game.cover, '160x220')} alt={`Portada de ${game.title}`} className="h-14 w-10 object-cover border border-vault-border shrink-0" loading="lazy" decoding="async" sizes="40px" width="160" height="220" onError={(event) => { if (!event.currentTarget.dataset.original && game.cover) { event.currentTarget.dataset.original = 'true'; event.currentTarget.src = game.cover; } }} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-vault-text truncate hover:text-vault-primary">{game.title}</div>
                    <div className="text-xs mt-0.5 text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>
                      {game.year} · {game.developer} · {game.genre[0]}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {game.platform.slice(0, 2).map((platform) => (
                      <span key={platform} className="text-xs px-1.5 py-0.5 border border-vault-border text-vault-muted font-mono-custom" style={{ fontSize: '0.55rem' }}>
                        {platform}
                      </span>
                    ))}
                    <ScoreBadge score={game.score} size="xs" maxScore={5} />
                  </div>
                </Link>
              ))}
            </div>
          )}

          {results.length === 0 && (
            <div className="text-center py-20 border border-vault-border bg-vault-card">
              <div className="text-5xl mb-4" aria-hidden="true">:/</div>
              <div className="font-pixel text-vault-muted" style={{ fontSize: '0.6rem', letterSpacing: '0.08em', lineHeight: 2 }}>
                SIN RESULTADOS<br />
                <span style={{ fontSize: '0.5rem' }}>INTENTA CON OTROS FILTROS</span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-6 px-4 py-2 border border-vault-primary text-vault-primary font-mono-custom text-xs hover:shadow-primary transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                  style={{ fontSize: '0.65rem', letterSpacing: '0.06em' }}
                >
                  LIMPIAR FILTROS
                </button>
              )}
            </div>
          )}

          {catalogMeta.pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3 font-mono-custom" aria-label="Paginación del catálogo">
              <button
                type="button"
                onClick={() => changePage(page - 1)}
                disabled={page <= 1 || loading}
                className="border border-vault-border px-3 py-2 text-xs text-vault-muted transition-colors hover:border-vault-primary hover:text-vault-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                &lt; ANTERIOR
              </button>
              <span className="text-xs text-vault-muted" aria-live="polite">
                PÁGINA {page} / {catalogMeta.pages}
              </span>
              <button
                type="button"
                onClick={() => changePage(page + 1)}
                disabled={page >= catalogMeta.pages || loading}
                className="border border-vault-border px-3 py-2 text-xs text-vault-muted transition-colors hover:border-vault-primary hover:text-vault-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                SIGUIENTE &gt;
              </button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

export default Games;
