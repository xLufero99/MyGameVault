import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import GameCard from '../../components/games/GameCard.jsx';
import { ActiveFilterChip, FilterAccordionSection } from '../../components/games/CatalogFilters.jsx';
import { ScoreBadge } from '../../components/ui/ScoreBar.jsx';
import { getDiscoverGames } from '../../services/api.js';
import { getOptimizedRawgImage } from '../../utils/images.js';
import {
  CATALOG_GENRES,
  CATALOG_PLATFORM_GROUPS,
  getGenreLabel,
  getPlatformLabel,
  normalizeGenreValue,
  normalizeSelectedPlatform,
  serializeGenreParam,
} from '../../data/catalogFilters.js';

const SORT_OPTIONS = [
  { value: 'score', label: 'SCORE' },
  { value: 'year', label: 'AÑO' },
  { value: 'members', label: 'MIEMBROS' },
  { value: 'title', label: 'TÍTULO' },
];

const CURRENT_YEAR = new Date().getFullYear();
const QUICK_YEARS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];
const MIN_YEAR = 1950;
const MAX_YEAR = CURRENT_YEAR + 5;
const discoverCache = new Map();

function getGameGenres(value) {
  let values = [];
  if (Array.isArray(value)) values = value;
  else if (typeof value === 'string') values = value.split(',');
  return values
    .map((genre) => {
      if (typeof genre === 'string') return genre.trim();
      return genre?.name || genre?.slug || '';
    })
    .filter(Boolean)
    .slice(0, 2);
}

function getParam(searchParams, key) {
  return searchParams.get(key) || '';
}

function parseYearParam(value) {
  if (!/^\d{4}$/.test(value)) return '';
  const year = Number(value);
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) return '';
  return String(year);
}

function parseMinScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0 || num > 5) return 0;
  return num;
}

function getDefaultOpenSections() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return { genre: true, platform: true, year: true, score: true };
  }
  const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
  return { genre: isDesktop, platform: isDesktop, year: isDesktop, score: isDesktop };
}

function getDefaultOpenPlatformGroups() {
  return CATALOG_PLATFORM_GROUPS.reduce((acc, group) => {
    acc[group.label] = true;
    return acc;
  }, {});
}

function normalizeDraftYear(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, 4);
}

function validateYearDraft(value) {
  const normalized = normalizeDraftYear(value);
  if (!normalized) return { value: '', error: '' };
  if (!/^\d{4}$/.test(normalized)) return { value: normalized, error: 'Introduce un año de 4 dígitos.' };
  const yearNumber = Number(normalized);
  if (!Number.isInteger(yearNumber) || yearNumber < MIN_YEAR || yearNumber > MAX_YEAR) {
    return { value: normalized, error: `El año debe estar entre ${MIN_YEAR} y ${MAX_YEAR}.` };
  }
  return { value: normalized, error: '' };
}

function getCatalogResults(games, minScore, sortBy) {
  const eligible = games.filter((game) => {
    if (minScore <= 0) return true;
    return typeof game.score === 'number' && Number.isFinite(game.score) && game.score >= minScore;
  });
  const comparators = {
    score: (a, b) => (b.score ?? -1) - (a.score ?? -1),
    year: (a, b) => (b.year || 0) - (a.year || 0),
    members: (a, b) => b.members - a.members,
    title: (a, b) => a.title.localeCompare(b.title),
  };
  return [...eligible].sort(comparators[sortBy] || comparators.score).slice(0, 24);
}

function buildActiveFilters({ genre, platform, year, minScore, remove }) {
  return [
    genre && { key: 'genre', label: `Género: ${getGenreLabel(genre)}`, onRemove: () => remove('genre') },
    platform && { key: 'platform', label: `Plataforma: ${getPlatformLabel(platform)}`, onRemove: () => remove('platform') },
    year && { key: 'year', label: `Año: ${year}`, onRemove: () => remove('year') },
    minScore > 0 && { key: 'minScore', label: `Puntuación mín.: ${minScore}/5`, onRemove: () => remove('minScore') },
  ].filter(Boolean);
}

function CatalogStatus({ loading, games, error }) {
  return <>
    {loading && games.length === 0 && !error && (
      <div className="mb-8 border border-vault-primary bg-vault-card p-6 text-center shadow-card-hover" role="status" aria-live="polite">
        <div className="mb-3 font-pixel text-vault-primary" style={{ fontSize: '0.8rem', letterSpacing: '0.1em' }}>&gt; SINCRONIZANDO ÚLTIMOS DATOS...</div>
        <div className="mx-auto h-2 max-w-md overflow-hidden border border-vault-border bg-vault-card2" aria-hidden="true">
          <div className="h-full w-1/3 animate-pulse bg-vault-primary shadow-[0_0_10px_var(--px-primary)]" />
        </div>
        <p className="mt-3 text-xs text-vault-muted font-mono-custom">CONSULTANDO EL CATÁLOGO DE JUEGOS</p>
      </div>
    )}
    {loading && games.length > 0 && <p className="mb-6 text-vault-muted font-mono-custom" role="status" aria-live="polite">&gt; ACTUALIZANDO CATÁLOGO...</p>}
    {error && (
      <div className="mb-6 border border-vault-red bg-vault-card p-4 font-mono-custom" role="alert">
        <p className="text-vault-red">ERROR AL CARGAR EL CATÁLOGO: {error}</p>
        <p className="mt-2 text-xs text-vault-muted">Comprueba tu conexión o inténtalo de nuevo. Los resultados anteriores no se muestran para evitar confusión.</p>
      </div>
    )}
  </>;
}

function GenreCatalogFilter({ openSections, toggleSection, draftFilters, setDraftValue }) {
  return (
<FilterAccordionSection
              id="filter-genre"
              title="GÉNERO"
              color="text-vault-primary"
              isOpen={openSections.genre}
              activeCount={draftFilters.genre ? 1 : 0}
              onToggle={() => toggleSection('genre')}
            >
              <div className="space-y-2">
                <p className="font-mono-custom text-vault-muted" style={{ fontSize: '0.58rem', lineHeight: 1.6 }}>
                  Selección única temporal (el endpoint actual solo admite un género por consulta).
                </p>
                <button
                  type="button"
                  onClick={() => setDraftValue('genre', '')}
                  className={`w-full text-left px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${!draftFilters.genre ? 'border-vault-primary text-vault-primary bg-vault-primary/10' : 'border-vault-border text-vault-muted bg-transparent'}`}
                  style={{ fontSize: '0.65rem' }}
                  aria-pressed={!draftFilters.genre}
                >
                  {!draftFilters.genre && <span aria-hidden="true">&gt; </span>}TODOS
                </button>
                <div className="max-h-72 overflow-y-auto pr-1 space-y-1">
                  {CATALOG_GENRES.map((genre) => {
                    const active = draftFilters.genre === genre.value;
                    return (
                      <button
                        key={genre.value}
                        type="button"
                        onClick={() => setDraftValue('genre', active ? '' : genre.value)}
                        className={`w-full text-left px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${active ? 'border-vault-primary text-vault-primary bg-vault-primary/10' : 'border-vault-border text-vault-muted bg-transparent hover:border-vault-primary/60'}`}
                        style={{ fontSize: '0.65rem' }}
                        aria-pressed={active}
                      >
                        {active && <span aria-hidden="true">&gt; </span>}{genre.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </FilterAccordionSection>
  );
}

function PlatformCatalogFilter({ openSections, toggleSection, draftFilters, setDraftValue, openPlatformGroups, togglePlatformGroup }) {
  return (
<FilterAccordionSection
              id="filter-platform"
              title="PLATAFORMA"
              color="text-vault-cyan"
              isOpen={openSections.platform}
              activeCount={draftFilters.platform ? 1 : 0}
              onToggle={() => toggleSection('platform')}
            >
              <div className="space-y-3">
                <p className="font-mono-custom text-vault-muted" style={{ fontSize: '0.58rem', lineHeight: 1.6 }}>
                  Selección única (el endpoint actual solo admite una plataforma por consulta).
                </p>
                <button
                  type="button"
                  onClick={() => setDraftValue('platform', '')}
                  className={`w-full text-left px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${!draftFilters.platform ? 'border-vault-cyan text-vault-cyan bg-vault-cyan/10' : 'border-vault-border text-vault-muted bg-transparent'}`}
                  style={{ fontSize: '0.65rem' }}
                  aria-pressed={!draftFilters.platform}
                >
                  {!draftFilters.platform && <span aria-hidden="true">&gt; </span>}TODAS
                </button>

                {CATALOG_PLATFORM_GROUPS.map((group) => {
                  const count = group.options.filter((option) => option.value === draftFilters.platform).length;
                  const isOpen = openPlatformGroups[group.label] !== false;
                  const contentId = `platform-group-${group.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  return (
                    <div key={group.label} className="border border-vault-border/80 bg-vault-card2/30">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={contentId}
                        onClick={() => togglePlatformGroup(group.label)}
                        className="flex w-full items-center justify-between gap-2 border-b border-vault-border/80 px-2.5 py-2 text-left hover:bg-vault-card2/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                      >
                        <span className="font-mono-custom text-vault-text" style={{ fontSize: '0.6rem' }}>{group.label}</span>
                        <span className="flex items-center gap-2 font-mono-custom text-vault-muted" style={{ fontSize: '0.58rem' }}>
                          {count > 0 ? `(${count})` : `(${group.options.length})`}
                          <span aria-hidden="true">{isOpen ? 'v' : '>'}</span>
                        </span>
                      </button>
                      {isOpen && (
                        <div id={contentId} className="space-y-1 p-2">
                          {group.options.map((platform) => {
                            const active = draftFilters.platform === platform.value;
                            return (
                              <button
                                key={platform.value}
                                type="button"
                                onClick={() => setDraftValue('platform', active ? '' : platform.value)}
                                className={`w-full text-left px-3 py-2 border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${active ? 'border-vault-cyan text-vault-cyan bg-vault-cyan/10' : 'border-vault-border text-vault-muted bg-transparent hover:border-vault-cyan/50'}`}
                                style={{ fontSize: '0.65rem' }}
                                aria-pressed={active}
                              >
                                {active && <span aria-hidden="true">&gt; </span>}{platform.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </FilterAccordionSection>
  );
}

function YearCatalogFilter({ openSections, toggleSection, draftFilters, setDraftValue, handleYearSubmit, yearError, setYearError }) {
  return (
<FilterAccordionSection
              id="filter-year"
              title="AÑO DE LANZAMIENTO"
              color="text-vault-yellow"
              isOpen={openSections.year}
              activeCount={draftFilters.year ? 1 : 0}
              onToggle={() => toggleSection('year')}
            >
              <div className="space-y-3">
                <div>
                  <p className="mb-2 font-mono-custom text-vault-muted" style={{ fontSize: '0.6rem' }}>AÑOS RÁPIDOS</p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_YEARS.map((year) => {
                      const active = draftFilters.year === String(year);
                      return (
                        <button
                          key={year}
                          type="button"
                          onClick={() => { setDraftValue('year', String(year)); setYearError(''); }}
                          className={`border px-2 py-1.5 font-mono-custom transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${active ? 'border-vault-yellow bg-vault-yellow/10 text-vault-yellow' : 'border-vault-border text-vault-muted hover:border-vault-yellow hover:text-vault-yellow'}`}
                          style={{ fontSize: '0.62rem' }}
                          aria-pressed={active}
                        >
                          {year}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleYearSubmit} className="space-y-2">
                  <label className="block font-mono-custom text-vault-muted" style={{ fontSize: '0.6rem' }} htmlFor="year-custom">
                    AÑO PERSONALIZADO ({MIN_YEAR}-{MAX_YEAR})
                  </label>
                  <input
                    id="year-custom"
                    type="text"
                    inputMode="numeric"
                    pattern="\\d{4}"
                    maxLength={4}
                    value={draftFilters.year}
                    onChange={(event) => {
                      const next = normalizeDraftYear(event.target.value);
                      setDraftValue('year', next);
                      if (yearError) setYearError('');
                    }}
                    placeholder="1998"
                    className="w-full min-w-0 bg-vault-card2 border border-vault-border px-3 py-2 text-vault-text outline-none focus:border-vault-primary font-mono-custom"
                    style={{ fontSize: '0.7rem' }}
                    aria-invalid={yearError ? 'true' : 'false'}
                    aria-describedby={yearError ? 'year-error' : undefined}
                  />
                  {yearError && (
                    <p id="year-error" className="font-mono-custom text-vault-red" style={{ fontSize: '0.6rem' }} role="alert">
                      {yearError}
                    </p>
                  )}
                  <p className="font-mono-custom text-vault-muted" style={{ fontSize: '0.58rem' }}>
                    El año se aplica con el botón general.
                  </p>
                </form>

                <div className="flex items-center justify-between gap-3 border-t border-vault-border pt-2">
                  <p className="font-mono-custom text-vault-muted" style={{ fontSize: '0.6rem' }}>
                    {draftFilters.year ? `AÑO SELECCIONADO: ${draftFilters.year}` : 'SIN AÑO SELECCIONADO'}
                  </p>
                  {draftFilters.year && (
                    <button
                      type="button"
                      onClick={() => { setDraftValue('year', ''); setYearError(''); }}
                      className="font-mono-custom text-vault-muted underline decoration-vault-border underline-offset-2 transition-colors hover:text-vault-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                      style={{ fontSize: '0.6rem' }}
                    >
                      QUITAR
                    </button>
                  )}
                </div>
              </div>
            </FilterAccordionSection>
  );
}

function ScoreCatalogFilter({ openSections, toggleSection, draftFilters, handleMinScoreChangeDraft }) {
  return (
<FilterAccordionSection
              id="filter-score"
              title="PUNTUACIÓN RAWG"
              color="text-vault-green"
              isOpen={openSections.score}
              activeCount={draftFilters.minScore > 0 ? 1 : 0}
              onToggle={() => toggleSection('score')}
            >
              <div>
                <label className="block mb-2 font-mono-custom text-vault-muted" style={{ fontSize: '0.62rem' }} htmlFor="score-filter">
                  MÍNIMO: {draftFilters.minScore > 0 ? `${draftFilters.minScore}/5` : 'CUALQUIER PUNTUACIÓN'}
                </label>
                <input
                  id="score-filter"
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={draftFilters.minScore}
                  onChange={handleMinScoreChangeDraft}
                  className="w-full accent-vault-primary"
                  style={{ cursor: 'pointer' }}
                />
                <div className="flex justify-between mt-1">
                  <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>0</span>
                  <span className="text-xs text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>5</span>
                </div>
                <p className="mt-2 font-mono-custom text-vault-muted" style={{ fontSize: '0.58rem', lineHeight: 1.6 }}>
                  Escala RAWG 0-5. Con un mínimo activo, se excluyen juegos sin valoraciones verificables.
                </p>
              </div>
            </FilterAccordionSection>
  );
}

function CatalogSidebar({ isMobileFiltersOpen, setIsMobileFiltersOpen, activeFilterCount, openSections, toggleSection, draftFilters, setDraftValue, openPlatformGroups, togglePlatformGroup, handleYearSubmit, yearError, setYearError, handleMinScoreChangeDraft, hasPendingFilterChanges, canApplyFilters, applyDraftFilters, clearAllFiltersAndSearch }) {
  return (
        <div>
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen((current) => !current)}
            aria-expanded={isMobileFiltersOpen}
            aria-controls="catalog-filters-panel"
            className="mb-4 flex w-full items-center justify-between gap-3 border border-vault-border bg-vault-card px-4 py-3 text-left font-mono-custom text-vault-text transition-colors hover:border-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary lg:hidden"
            style={{ fontSize: '0.68rem', letterSpacing: '0.06em' }}
          >
            <span>{isMobileFiltersOpen ? 'OCULTAR FILTROS' : 'MOSTRAR FILTROS'}</span>
            <span className="text-vault-primary">{activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
          </button>

          <aside
            id="catalog-filters-panel"
            className={`${isMobileFiltersOpen ? 'block' : 'hidden'} space-y-3 lg:block`}
            aria-label="Filtros del catálogo"
          >
            <GenreCatalogFilter openSections={openSections} toggleSection={toggleSection} draftFilters={draftFilters} setDraftValue={setDraftValue} />

            <PlatformCatalogFilter openSections={openSections} toggleSection={toggleSection} draftFilters={draftFilters} setDraftValue={setDraftValue} openPlatformGroups={openPlatformGroups} togglePlatformGroup={togglePlatformGroup} />

            <YearCatalogFilter openSections={openSections} toggleSection={toggleSection} draftFilters={draftFilters} setDraftValue={setDraftValue} handleYearSubmit={handleYearSubmit} yearError={yearError} setYearError={setYearError} />

            <ScoreCatalogFilter openSections={openSections} toggleSection={toggleSection} draftFilters={draftFilters} handleMinScoreChangeDraft={handleMinScoreChangeDraft} />

            <div className="border border-vault-border bg-vault-card/40 p-3 space-y-2">
              {hasPendingFilterChanges && (
                <p className="font-mono-custom text-vault-yellow" style={{ fontSize: '0.6rem' }} aria-live="polite">
                  Hay cambios sin aplicar.
                </p>
              )}
              <button
                type="button"
                onClick={() => applyDraftFilters({ closeMobile: true })}
                disabled={!canApplyFilters}
                className={`w-full border px-3 py-2.5 font-mono-custom transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${canApplyFilters ? 'border-vault-primary bg-vault-primary text-vault-bg hover:shadow-primary' : 'cursor-not-allowed border-vault-border text-vault-muted bg-transparent opacity-60'}`}
                style={{ fontSize: '0.68rem', letterSpacing: '0.06em' }}
              >
                APLICAR FILTROS
              </button>
              <button
                type="button"
                onClick={clearAllFiltersAndSearch}
                className="w-full py-2 border border-vault-border hover:border-vault-red hover:text-vault-red transition-all text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                style={{ fontSize: '0.65rem' }}
              >
                X LIMPIAR FILTROS
              </button>
            </div>
          </aside>
        </div>
  );
}

function Games() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [catalogMeta, setCatalogMeta] = useState({ total: 0, page: 1, pages: 1 });
  const [searchDraft, setSearchDraft] = useState(() => getParam(new URLSearchParams(window.location.search), 'search'));
  const [openSections, setOpenSections] = useState(getDefaultOpenSections);
  const [openPlatformGroups, setOpenPlatformGroups] = useState(getDefaultOpenPlatformGroups);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const latestRequestRef = useRef(0);
  const abortRef = useRef(null);
  const searchDebounceRef = useRef(null);

  const query = getParam(searchParams, 'search');
  const pageParam = Number(getParam(searchParams, 'page') || '1');
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const appliedGenre = normalizeGenreValue(getParam(searchParams, 'genre'));
  const appliedPlatform = normalizeSelectedPlatform(getParam(searchParams, 'platform'));
  const appliedYear = parseYearParam(getParam(searchParams, 'year'));
  const sortParam = getParam(searchParams, 'sort');
  const sortBy = SORT_OPTIONS.some((option) => option.value === sortParam) ? sortParam : 'score';
  const appliedMinScore = parseMinScore(getParam(searchParams, 'minScore'));
  const viewParam = getParam(searchParams, 'view');
  const viewMode = viewParam === 'list' ? 'list' : 'grid';

  const [draftFilters, setDraftFilters] = useState({
    genre: appliedGenre,
    platform: appliedPlatform,
    year: appliedYear,
    minScore: appliedMinScore,
  });
  const [yearError, setYearError] = useState('');

  useEffect(() => {
    setSearchDraft(query);
  }, [query]);

  useEffect(() => {
    setDraftFilters({
      genre: appliedGenre,
      platform: appliedPlatform,
      year: appliedYear,
      minScore: appliedMinScore,
    });
    setYearError('');
  }, [appliedGenre, appliedPlatform, appliedYear, appliedMinScore]);

  function cancelPendingSearchDebounce() {
    if (searchDebounceRef.current) {
      window.clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
  }

  function invalidatePendingRequests() {
    latestRequestRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }

  useEffect(() => {
    const normalizedDraft = searchDraft.trim();
    if (normalizedDraft === query) return undefined;
    cancelPendingSearchDebounce();
    searchDebounceRef.current = window.setTimeout(() => {
      searchDebounceRef.current = null;
      updateParams({ search: normalizedDraft, page: '' }, { replace: true });
    }, 350);
    return () => {
      if (searchDebounceRef.current) {
        window.clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft, query]);

  const hasAppliedCatalogFilters = Boolean(appliedGenre || appliedPlatform || appliedYear);

  useEffect(() => {
    const requestId = latestRequestRef.current + 1;
    latestRequestRef.current = requestId;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const cacheKey = JSON.stringify({
      query,
      page,
      genre: appliedGenre,
      platform: appliedPlatform,
      year: appliedYear,
    });
    const cached = discoverCache.get(cacheKey);
    if (cached) {
      setCatalogMeta(cached.meta);
      setGames(cached.games);
      setLoadError('');
      setLoading(false);
      return () => {
        if (abortRef.current === controller) abortRef.current = null;
      };
    }

    setLoading(true);
    setLoadError('');
    setGames([]);
    setCatalogMeta({ total: 0, page: query.trim() || hasAppliedCatalogFilters ? page : 1, pages: 1 });

    const requests = [{ page, year: appliedYear }];

    Promise.all(requests.map(({ page: requestedPage, year: requestedYear }) => getDiscoverGames({
      search: query,
      page: requestedPage,
      size: 24,
      genre: appliedGenre,
      platform: appliedPlatform,
      year: appliedYear || requestedYear,
      ordering: query.trim() ? '' : '-rating',
      signal: controller.signal,
    })))
      .then((responses) => {
        if (latestRequestRef.current !== requestId) return;
        const data = responses[0];
        const fallbackPage = query.trim() || hasAppliedCatalogFilters ? page : 1;
        const meta = {
          total: data.total ?? 0,
          page: data.page ?? fallbackPage,
          pages: Math.max(1, Math.ceil((data.total ?? 0) / (data.size ?? 20))),
        };
        const seen = new Set();
        const nextGames = [];
        for (const response of responses) {
          for (const game of (response.items || [])) {
            const id = game.external_id;
            if (id === null || id === undefined || seen.has(id)) continue;
            seen.add(id);
            nextGames.push({
              id,
              title: game.title,
              cover: game.cover,
              genre: getGameGenres(game.genres),
              platform: game.platforms,
              developer: 'RAWG',
              year: game.year ?? 0,
              score: typeof game.rating === 'number' && Number.isFinite(game.rating) ? game.rating : null,
              ratingsCount: game.ratings_count || game.added || 0,
              members: 0,
            });
          }
        }
        discoverCache.set(cacheKey, { meta, games: nextGames });
        setCatalogMeta(meta);
        setGames(nextGames);
        setLoadError('');
      })
      .catch((reason) => {
        if (latestRequestRef.current !== requestId || reason?.name === 'AbortError') return;
        setGames([]);
        setCatalogMeta({ total: 0, page: 1, pages: 1 });
        setLoadError(reason?.message || 'No se pudo cargar el catálogo.');
      })
      .finally(() => {
        if (latestRequestRef.current === requestId) setLoading(false);
      });

    return () => {
      if (abortRef.current === controller) {
        controller.abort();
        abortRef.current = null;
      }
    };
  }, [query, page, appliedGenre, appliedPlatform, appliedYear, hasAppliedCatalogFilters]);

  const results = useMemo(() => {
    return getCatalogResults(games, appliedMinScore, sortBy);
  }, [games, appliedMinScore, sortBy]);

  function updateParams(changes, options) {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === null || value === undefined) next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next, options);
  }

  function toggleSection(key) {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }));
  }

  function togglePlatformGroup(label) {
    setOpenPlatformGroups((current) => ({ ...current, [label]: !current[label] }));
  }

  function handleSearchChange(event) {
    setSearchDraft(event.target.value);
  }

  function clearSearch() {
    cancelPendingSearchDebounce();
    setSearchDraft('');
    updateParams({ search: '', page: '' }, { replace: true });
  }

  function setDraftValue(key, value) {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  }

  const yearValidation = validateYearDraft(draftFilters.year);
  const hasPendingFilterChanges =
    draftFilters.genre !== appliedGenre ||
    draftFilters.platform !== appliedPlatform ||
    yearValidation.value !== appliedYear ||
    draftFilters.minScore !== appliedMinScore;
  const canApplyFilters = hasPendingFilterChanges && !yearValidation.error;

  function applyDraftFilters({ closeMobile = false } = {}) {
    const validation = validateYearDraft(draftFilters.year);
    if (validation.error) {
      setYearError(validation.error);
      return;
    }
    setYearError('');
    updateParams({
      genre: serializeGenreParam(draftFilters.genre),
      platform: normalizeSelectedPlatform(draftFilters.platform),
      year: validation.value,
      minScore: draftFilters.minScore === 0 ? '' : String(draftFilters.minScore),
      page: '',
    });
    if (closeMobile) setIsMobileFiltersOpen(false);
  }

  function handleYearSubmit(event) {
    event.preventDefault();
    applyDraftFilters({ closeMobile: false });
  }

  function handleSortChange(event) {
    const value = event.target.value;
    updateParams({ sort: value === 'score' ? '' : value });
  }

  function handleMinScoreChangeDraft(event) {
    const value = Number(event.target.value);
    const nextValue = Number.isFinite(value) && value >= 0 && value <= 5 ? value : 0;
    setDraftValue('minScore', nextValue);
  }

  function handleViewChange(mode) {
    updateParams({ view: mode === 'grid' ? '' : mode });
  }

  function clearAllFiltersAndSearch() {
    cancelPendingSearchDebounce();
    invalidatePendingRequests();
    setSearchDraft('');
    setDraftFilters({ genre: '', platform: '', year: '', minScore: 0 });
    setYearError('');
    setGames([]);
    setCatalogMeta({ total: 0, page: 1, pages: 1 });
    setLoadError('');
    setLoading(true);
    updateParams({
      search: '',
      genre: '',
      platform: '',
      year: '',
      minScore: '',
      sort: '',
      page: '',
    });
  }

  function removeAppliedFilter(key) {
    const resetters = {
      genre: () => setDraftFilters((current) => ({ ...current, genre: '' })),
      platform: () => setDraftFilters((current) => ({ ...current, platform: '' })),
      year: () => { setDraftFilters((current) => ({ ...current, year: '' })); setYearError(''); },
      minScore: () => setDraftFilters((current) => ({ ...current, minScore: 0 })),
    };
    const reset = Object.hasOwn(resetters, key) ? resetters[key] : null;
    if (!reset) return;
    reset();
    updateParams({ [key]: '', page: '' });
  }

  function changePage(nextPage) {
    const boundedPage = Math.max(1, Math.min(nextPage, catalogMeta.pages));
    updateParams({ page: boundedPage === 1 ? '' : String(boundedPage) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const activeFilters = buildActiveFilters({
    genre: appliedGenre,
    platform: appliedPlatform,
    year: appliedYear,
    minScore: appliedMinScore,
    remove: removeAppliedFilter,
  });

  const activeFilterCount = activeFilters.length;
  const hasActiveFilters = activeFilterCount > 0;
  const hasAnyControls = hasActiveFilters || query.trim() !== '' || sortBy !== 'score' || viewMode !== 'grid';

  return (
    <div className="animate-fade max-w-7xl mx-auto px-4 py-10">
      <h1 className="sr-only">Catálogo de juegos</h1>
      <CatalogStatus loading={loading} games={games} error={loadError} />

      <div className="mb-8">
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-vault-primary font-mono-custom" aria-hidden="true">&gt;</span>
          <input
            type="text"
            value={searchDraft}
            onChange={handleSearchChange}
            placeholder="BUSCAR JUEGOS..."
            aria-label="Buscar juegos por título"
            className="w-full bg-vault-card border border-vault-border pl-10 pr-10 py-4 text-vault-text outline-none focus:border-vault-primary transition-colors font-mono-custom placeholder:text-vault-muted"
            style={{ fontSize: '0.8rem', letterSpacing: '0.04em' }}
          />
          {searchDraft && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-sm hover:text-vault-red transition-colors text-vault-muted font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              aria-label="Limpiar búsqueda"
            >
              X
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8">
        <CatalogSidebar isMobileFiltersOpen={isMobileFiltersOpen} setIsMobileFiltersOpen={setIsMobileFiltersOpen} activeFilterCount={activeFilterCount} openSections={openSections} toggleSection={toggleSection} draftFilters={draftFilters} setDraftValue={setDraftValue} openPlatformGroups={openPlatformGroups} togglePlatformGroup={togglePlatformGroup} handleYearSubmit={handleYearSubmit} yearError={yearError} setYearError={setYearError} handleMinScoreChangeDraft={handleMinScoreChangeDraft} hasPendingFilterChanges={hasPendingFilterChanges} canApplyFilters={canApplyFilters} applyDraftFilters={applyDraftFilters} clearAllFiltersAndSearch={clearAllFiltersAndSearch} />
        <div>
          <div className="mb-4 flex flex-col gap-3 border border-vault-border bg-vault-card/40 p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono-custom text-vault-muted" style={{ fontSize: '0.72rem' }}>
                {query.trim()
                  ? <>RESULTADOS PARA <span className="text-vault-primary">"{query.trim().toUpperCase()}"</span></>
                  : 'CATÁLOGO COMPLETO'}
                <span className="text-vault-muted/70"> — {catalogMeta.total} VIDEOJUEGOS</span>
              </p>
              <div className="flex gap-1" aria-label="Cambiar vista">
                <button
                  type="button"
                  onClick={() => handleViewChange('grid')}
                  aria-label="Vista en cuadrícula"
                  aria-pressed={viewMode === 'grid'}
                  className={`px-2 py-1.5 text-xs border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${viewMode === 'grid' ? 'border-vault-primary text-vault-primary' : 'border-vault-border text-vault-muted bg-transparent'}`}
                >
                  CUAD
                </button>
                <button
                  type="button"
                  onClick={() => handleViewChange('list')}
                  aria-label="Vista en lista"
                  aria-pressed={viewMode === 'list'}
                  className={`px-2 py-1.5 text-xs border transition-all font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${viewMode === 'list' ? 'border-vault-primary text-vault-primary' : 'border-vault-border text-vault-muted bg-transparent'}`}
                >
                  LIST
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-custom text-vault-muted" style={{ fontSize: '0.62rem' }}>
                  FILTROS ACTIVOS: {activeFilterCount}
                </span>
                {activeFilters.map((filter) => (
                  <ActiveFilterChip key={filter.key} label={filter.label} onRemove={filter.onRemove} />
                ))}
                {!hasActiveFilters && (
                  <span className="font-mono-custom text-vault-muted/80" style={{ fontSize: '0.6rem' }}>
                    Ninguno
                  </span>
                )}
              </div>
              {hasAnyControls && (
                <button
                  type="button"
                  onClick={clearAllFiltersAndSearch}
                  className="self-start border border-vault-border px-2.5 py-1.5 font-mono-custom text-vault-muted transition-colors hover:border-vault-red hover:text-vault-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:self-auto"
                  style={{ fontSize: '0.6rem' }}
                >
                  LIMPIAR TODO
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono-custom text-vault-muted" style={{ fontSize: '0.6rem', lineHeight: 1.6 }}>
                Filtros con APLICAR. Género/plataforma sin año consultan todas las épocas disponibles (el catálogo inicial usa los 3 años recientes).
              </p>
              <div className="flex items-center gap-2">
                <label className="text-xs text-vault-muted font-mono-custom whitespace-nowrap" style={{ fontSize: '0.65rem' }} htmlFor="sort-select">
                  ORDENAR:
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={handleSortChange}
                  className="bg-vault-card border border-vault-border px-3 py-2 text-vault-text outline-none focus:border-vault-primary font-mono-custom"
                  style={{ fontSize: '0.68rem' }}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {viewMode === 'grid' && results.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
              {results.map((game) => (
                <GameCard key={game.id} game={game} scoreMax={5} />
              ))}
            </div>
          )}

          {viewMode === 'list' && results.length > 0 && (
            <div className="space-y-2">
              {results.map((game) => (
                <Link
                  key={game.id}
                  to={`/games/${game.id}`}
                  className="flex items-center gap-4 p-3 border border-vault-border bg-vault-card hover:border-vault-primary hover:shadow-card-hover transition-all duration-200 text-left group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                >
                  {game.cover ? (
                    <img
                      src={getOptimizedRawgImage(game.cover, 200)}
                      alt={`Portada de ${game.title}`}
                      className="w-12 h-16 object-cover shrink-0 border border-vault-border"
                      loading="lazy"
                      width="48"
                      height="64"
                      onError={(event) => {
                        if (!event.currentTarget.dataset.original && game.cover) {
                          event.currentTarget.dataset.original = 'true';
                          event.currentTarget.src = game.cover;
                        } else {
                          event.currentTarget.style.visibility = 'hidden';
                        }
                      }}
                    />
                  ) : (
                    <div className="flex h-16 w-12 shrink-0 items-center justify-center border border-vault-border bg-vault-card2 font-pixel text-vault-muted" aria-label="Sin portada">
                      ?
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-vault-text truncate group-hover:text-vault-primary transition-colors">
                      {game.title}
                    </div>
                    <div className="flex gap-2 mt-1 flex-wrap">
                      {getGameGenres(game.genre).map((g) => (
                        <span
                          key={g}
                          className="text-xs px-1.5 py-0.5 border border-vault-primary text-vault-primary font-mono-custom"
                          style={{ fontSize: '0.6rem' }}
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                    <div className="text-xs text-vault-muted mt-1 font-mono-custom">
                      {game.year > 0 ? game.year : '—'} · {game.developer}
                    </div>
                  </div>
                  <div className="shrink-0 w-28 flex flex-col items-end gap-1">
                    {game.score !== null && game.score > 0 ? (
                      <ScoreBadge score={game.score} maxScore={5} />
                    ) : (
                      <span className="text-vault-muted font-mono-custom" style={{ fontSize: '0.6rem' }}>—</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {!loading && !loadError && results.length === 0 && (
            <div className="text-center py-20">
              <div className="text-5xl mb-4 opacity-20 font-pixel text-vault-primary">?</div>
              <p className="text-sm text-vault-muted mb-2 font-mono-custom">
                NO SE ENCONTRARON JUEGOS
              </p>
              <p className="text-xs text-vault-muted font-mono-custom">
                &gt; PRUEBA A CAMBIAR LOS FILTROS O LA BÚSQUEDA
              </p>
            </div>
          )}

          {!loading && results.length > 0 && catalogMeta.pages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => changePage(page - 1)}
                disabled={page <= 1}
                className="px-4 py-2 border border-vault-border text-vault-muted font-mono-custom hover:border-vault-primary hover:text-vault-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                style={{ fontSize: '0.65rem' }}
              >
                ANTERIOR
              </button>
              <span className="text-vault-muted font-mono-custom" style={{ fontSize: '0.65rem' }}>
                PÁGINA {catalogMeta.page} / {catalogMeta.pages}
              </span>
              <button
                type="button"
                onClick={() => changePage(page + 1)}
                disabled={page >= catalogMeta.pages}
                className="px-4 py-2 border border-vault-border text-vault-muted font-mono-custom hover:border-vault-primary hover:text-vault-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                style={{ fontSize: '0.65rem' }}
              >
                SIGUIENTE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Games;
