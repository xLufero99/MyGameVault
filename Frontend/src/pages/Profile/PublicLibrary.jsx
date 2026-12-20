import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import Avatar from "../../components/profile/Avatar";
import { LibraryCover } from "../../components/profile/ProfileLibraryPreview";
import { useAuth } from "../../hooks/useAuth";
import { getDiscoverGame } from "../../services/api";
import { getStoredAccessToken } from "../../services/auth";
import {
  getProfile,
  getUserLibrary,
  isValidUserId,
  PUBLIC_LIBRARY_CATEGORIES,
  PUBLIC_LIBRARY_FILTERS,
} from "../../services/profile";

const FETCH_PAGE_SIZE = 100;
const MAX_FETCH_PAGES = 20;
const CLIENT_PAGE_SIZE = 24;
const COVER_CONCURRENCY = 4;

const INITIAL_VIEW_STATE = { key: null, status: "loading", profile: null, data: null, error: null };
const INITIAL_COVER_STATE = { key: null, items: {} };

const STATUS_LABELS = {
  playing: "JUGANDO",
  completed: "COMPLETADO",
  plan_to_play: "POR JUGAR",
  on_hold: "PAUSADO",
  dropped: "ABANDONADO",
};

function formatCount(value) {
  return typeof value === "number" && Number.isFinite(value) ? value.toLocaleString("es-ES") : "0";
}

function feedbackError(error, fallbackMessage) {
  return {
    status: error?.status ?? 0,
    message: error?.message || fallbackMessage,
  };
}

function isRequestCancelled(error, signal, active) {
  return !active || signal.aborted || error?.isAborted || error?.name === "AbortError";
}

function retryAfterUnauthorized(error, snapshot, hadStoredToken, handleUnauthorized, setRetryKey) {
  if (error?.status !== 401 || !handleUnauthorized(snapshot) || !hadStoredToken) return false;
  setRetryKey((current) => current + 1);
  return true;
}

function shouldSkipLibraryFailure(error, signal, active, authContext) {
  if (isRequestCancelled(error, signal, active)) return true;
  return retryAfterUnauthorized(error, ...authContext);
}

function setProfileLoadFailure(error, context) {
  const { key, signal, active, snapshot, hadStoredToken, handleUnauthorized, setRetryKey, setViewState } = context;
  if (shouldSkipLibraryFailure(error, signal, active, [snapshot, hadStoredToken, handleUnauthorized, setRetryKey])) return;
  setViewState({
    key,
    status: "error",
    profile: null,
    data: null,
    error: feedbackError(error, "No se pudo cargar el perfil. Inténtalo de nuevo."),
  });
}

function setLibraryLoadFailure(error, profile, context) {
  const { key, signal, active, snapshot, hadStoredToken, handleUnauthorized, setRetryKey, setViewState } = context;
  if (shouldSkipLibraryFailure(error, signal, active, [snapshot, hadStoredToken, handleUnauthorized, setRetryKey])) return;
  if (error?.status === 403) {
    setViewState({ key, status: "private", profile, data: null, error: null });
    return;
  }
  setViewState({
    key,
    status: "error",
    profile,
    data: null,
    error: feedbackError(error, "No se pudo cargar la biblioteca. Inténtalo de nuevo."),
  });
}

function coverKey(entry) {
  if (entry?.external_id !== null && entry?.external_id !== undefined) return `external-${entry.external_id}`;
  if (entry?.game_id) return `game-${entry.game_id}`;
  return null;
}

function gamePath(entry) {
  const id = entry?.external_id;
  return id === null || id === undefined || id === "" ? null : `/games/${encodeURIComponent(String(id))}`;
}

function pickCoverUrl(game) {
  if (!game || typeof game !== "object") return "";
  for (const candidate of [game.background_image, game.background_image_additional]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

function collectCoverRequests(items) {
  const seedCovers = {};
  const missingCovers = [];
  for (const entry of items) {
    const key = coverKey(entry);
    if (key === null) continue;
    if (entry.cover_url) seedCovers[key] = entry.cover_url;
    else if (entry.external_id !== null && entry.external_id !== undefined) missingCovers.push(entry);
  }
  return { seedCovers, missingCovers };
}

function updateCover(setCoverState, key, entryKey, coverUrl) {
  setCoverState((current) => current.key === key
    ? { ...current, items: { ...current.items, [entryKey]: coverUrl } }
    : current);
}

async function loadMissingLibraryCovers(entries, { key, signal, isActive, setCoverState }) {
  await mapWithConcurrency(entries, COVER_CONCURRENCY, async (entry) => {
    if (!isActive() || signal.aborted) return;
    const entryKey = coverKey(entry);
    try {
      const game = await getDiscoverGame(entry.external_id, { signal });
      if (isActive() && !signal.aborted) updateCover(setCoverState, key, entryKey, pickCoverUrl(game));
    } catch (error) {
      if (!isRequestCancelled(error, signal, isActive())) updateCover(setCoverState, key, entryKey, "");
    }
  }, signal);
}

async function mapWithConcurrency(items, limit, mapper, signal) {
  let index = 0;
  async function worker() {
    while (index < items.length) {
      if (signal.aborted) return;
      const current = index;
      index += 1;
      await mapper(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

async function loadAllLibrary(userId, { signal }) {
  let firstPage = null;
  let items = [];
  let loadedPages = 0;

  for (let page = 1; page <= MAX_FETCH_PAGES; page += 1) {
    const response = await getUserLibrary(userId, { page, size: FETCH_PAGE_SIZE, signal });
    if (!firstPage) firstPage = response;
    items = items.concat(response.items);
    loadedPages = page;
    if (response.pages <= page) {
      return { ...firstPage, items, loadedPages, isComplete: true };
    }
  }

  return { ...firstPage, items, loadedPages, isComplete: false };
}

function matchesFilter(entry, filter, query) {
  if (filter === "favorites") {
    if (!entry.favorite) return false;
  } else if (filter === "reviewed") {
    if (!entry.reviewed) return false;
  } else if (filter !== "all" && entry.status !== filter) {
    return false;
  }
  if (!query) return true;
  return String(entry.title || "").toLocaleLowerCase("es-ES").includes(query);
}

function StatePanel({ title, message, onRetry, showExplore = false }) {
  return (
    <div className="animate-fade mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="border border-vault-border bg-vault-card p-6 text-center sm:p-8">
        <p className="font-pixel text-[0.68rem] leading-[1.9] tracking-[0.08em] text-vault-primary sm:text-[0.78rem]">{title}</p>
        <p className="mt-4 font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">{message}</p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {typeof onRetry === "function" && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center justify-center border border-vault-primary px-4 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-primary transition-all hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            >
              REINTENTAR
            </button>
          )}
          {showExplore && (
            <Link
              to="/games"
              className="inline-flex items-center justify-center border border-vault-border px-4 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            >
              EXPLORAR JUEGOS &gt;
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function renderLibraryStatus({ validUserId, isAuthLoading, currentView, handleRetry }) {
  if (!validUserId) return <StatePanel title="IDENTIFICADOR NO VÁLIDO" message="El identificador del usuario no tiene el formato esperado. Revisa la dirección o vuelve al catálogo." showExplore />;
  if (isAuthLoading || currentView.status === "loading") return <StatePanel title="CARGANDO BIBLIOTECA..." message="Consultando la biblioteca en el servidor." />;
  if (currentView.status === "private") {
    return <StatePanel title="BIBLIOTECA PRIVADA" message={`La biblioteca de ${currentView.profile?.username || "este usuario"} no está disponible públicamente.`} showExplore />;
  }
  if (currentView.status === "error") {
    const isNotFound = currentView.error?.status === 404;
    return <StatePanel
      title={isNotFound ? "USUARIO NO ENCONTRADO" : "NO SE PUDO CARGAR LA BIBLIOTECA"}
      message={currentView.error?.message || "No se pudo cargar la biblioteca. Inténtalo de nuevo."}
      onRetry={handleRetry}
      showExplore={isNotFound}
    />;
  }
  if (!currentView.profile || !currentView.data) {
    return <StatePanel title="NO SE PUDO CARGAR LA BIBLIOTECA" message="La respuesta del servidor no contiene un perfil o una biblioteca válida." onRetry={handleRetry} showExplore />;
  }
  return null;
}

function LibraryCard({ entry, coverUrl }) {
  const title = typeof entry.title === "string" && entry.title.trim() ? entry.title.trim() : "Juego sin título";
  const path = gamePath(entry);
  const status = STATUS_LABELS[entry.status] || String(entry.status || "").toUpperCase();
  const content = (
    <>
      <LibraryCover entry={entry} coverUrl={coverUrl} />
      <div className="min-w-0 bg-vault-card p-2.5">
        <h3 className="line-clamp-2 min-h-[2rem] text-[0.76rem] font-semibold leading-tight text-vault-text transition-colors group-hover:text-vault-primary group-focus-visible:text-vault-primary sm:text-[0.82rem]">
          {title}
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-2 font-mono-custom text-[0.62rem] text-vault-muted sm:text-[0.68rem]">
          <span>{status}</span>
          {entry.favorite && <span className="text-vault-yellow">FAVORITO</span>}
        </div>
      </div>
    </>
  );

  if (!path) return <div className="min-w-0 overflow-hidden border border-vault-border bg-vault-card">{content}</div>;
  return (
    <Link
      to={path}
      className="group min-w-0 overflow-hidden border border-vault-border bg-vault-card transition-colors hover:border-vault-primary hover:shadow-card-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
    >
      {content}
    </Link>
  );
}

function PublicLibraryContent({ profile, username, data, isOwner, backHref, filterOptions, activeFilter, setParam, search, resultStart, resultEnd, filteredItems, currentPage, totalPages, visibleItems, covers, handlePageChange }) {
  return (
    <div className="animate-fade">
      <section className="relative overflow-hidden border-b border-vault-border">
        <div className="absolute inset-0 bg-vault-card2" aria-hidden="true" />
        <div
          className="absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(ellipse at 15% 0%, rgba(224,64,251,0.18), transparent 55%), radial-gradient(ellipse at 90% 25%, rgba(0,229,255,0.12), transparent 45%), linear-gradient(180deg, rgba(18,18,30,0.25) 0%, #0a0a0f 100%)",
          }}
        />
        <div className="scanlines absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6 sm:pb-8 sm:pt-10 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-4">
              <Avatar src={profile.avatar_url} username={username} size="sm" />
              <div className="min-w-0 pb-1">
                <p className="font-mono-custom text-[0.68rem] tracking-[0.08em] text-vault-primary sm:text-xs">&gt; BIBLIOTECA PÚBLICA</p>
                <h1 className="mt-2 break-words font-mono-custom text-xl font-bold leading-tight text-vault-text [overflow-wrap:anywhere] sm:text-2xl">
                  {username}
                </h1>
                <p className="mt-2 font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
                  {formatCount(data.total)} {data.total === 1 ? "juego registrado" : "juegos registrados"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={backHref}
                className="inline-flex items-center border border-vault-border px-3 py-2 font-mono-custom text-[0.68rem] text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:text-[0.76rem]"
              >
                {isOwner ? "VOLVER AL PERFIL" : "VER PERFIL"} &gt;
              </Link>
              {isOwner && (
                <Link
                  to="/vault"
                  className="inline-flex items-center border border-vault-primary px-3 py-2 font-mono-custom text-[0.68rem] text-vault-primary transition-colors hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:text-[0.76rem]"
                >
                  EDITAR BIBLIOTECA &gt;
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <section aria-labelledby="public-library-heading" className="mb-6">
          <h2 id="public-library-heading" className="sr-only">Biblioteca de {username}</h2>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Filtrar biblioteca</legend>
              {filterOptions.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={activeFilter === option.key}
                  onClick={() => setParam("filter", option.key === "all" ? "" : option.key)}
                  className={`border px-3 py-2 font-mono-custom text-[0.66rem] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:text-[0.72rem] ${
                    activeFilter === option.key
                      ? "border-vault-primary bg-vault-primary/10 text-vault-primary"
                      : "border-vault-border bg-vault-card text-vault-muted hover:border-vault-cyan hover:text-vault-cyan"
                  }`}
                >
                  {option.label} <span className="opacity-70">{formatCount(option.count)}</span>
                </button>
              ))}
            </fieldset>
            <label className="block w-full lg:max-w-xs">
              <span className="sr-only">Buscar en la biblioteca</span>
              <input
                type="search"
                value={search}
                maxLength={100}
                placeholder="Buscar en la biblioteca"
                onChange={(event) => setParam("q", event.target.value)}
                className="w-full border border-vault-border bg-vault-card px-3 py-2 font-mono-custom text-xs text-vault-text placeholder:text-vault-muted focus:border-vault-cyan focus:outline-none"
              />
            </label>
          </div>
        </section>

        {!data.isComplete && (
          <output aria-live="polite" className="mb-5 block border border-vault-yellow/40 bg-vault-yellow/10 px-3 py-2 font-mono-custom text-[0.68rem] leading-relaxed text-vault-yellow sm:text-xs">
            Mostrando los primeros {formatCount(data.loadedPages * FETCH_PAGE_SIZE)} juegos de {formatCount(data.total)}. Los filtros y la búsqueda aplican solo a los juegos cargados.
          </output>
        )}

        {data.total === 0 ? (
          <div className="border border-vault-border bg-vault-card p-6 text-center sm:p-8">
            <p className="font-mono-custom text-sm text-vault-muted">
              {isOwner ? "Todavía no tienes juegos en tu biblioteca." : "Este usuario todavía no tiene juegos en su biblioteca."}
            </p>
            {isOwner && (
              <Link
                to="/games"
                className="mt-5 inline-flex items-center border border-vault-primary px-4 py-2.5 font-mono-custom text-[0.72rem] text-vault-primary transition-all hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              >
                EXPLORAR CATÁLOGO &gt;
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 font-mono-custom text-[0.68rem] text-vault-muted sm:text-xs">
              <p>
                {formatCount(resultStart)}–{formatCount(resultEnd)} de {formatCount(filteredItems.length)}
                {activeFilter !== "all" || search ? " en esta vista" : ""}
              </p>
              <p>PÁGINA {currentPage} / {totalPages}</p>
            </div>

            {visibleItems.length === 0 ? (
              <div className="border border-vault-border bg-vault-card p-6 text-center">
                <p className="font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
                  No hay juegos que coincidan con este filtro o búsqueda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                {visibleItems.map((entry) => (
                  <LibraryCard key={coverKey(entry) ?? entry.game_id} entry={entry} coverUrl={covers[coverKey(entry)] ?? entry.cover_url} />
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Paginación de biblioteca">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                  className="border border-vault-border px-3 py-2 font-mono-custom text-[0.68rem] text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-vault-border disabled:hover:text-vault-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                >
                  ANTERIOR
                </button>
                <span className="font-mono-custom text-xs text-vault-muted">{currentPage} / {totalPages}</span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                  className="border border-vault-border px-3 py-2 font-mono-custom text-[0.68rem] text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-vault-border disabled:hover:text-vault-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                >
                  SIGUIENTE
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );

}

export default function PublicLibrary() {
  const { userId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    isAuthLoading,
    getSessionSnapshot,
    handleUnauthorized,
  } = useAuth();
  const [retryKey, setRetryKey] = useState(0);
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const [coverState, setCoverState] = useState(INITIAL_COVER_STATE);

  const validUserId = isValidUserId(userId);
  const viewerId = typeof user?.id === "string" ? user.id : "";
  const requestKey = validUserId ? `${userId.trim()}|${viewerId || "guest"}|${retryKey}` : "";
  const currentView = viewState.key === requestKey ? viewState : INITIAL_VIEW_STATE;

  const rawFilter = searchParams.get("filter") || "all";
  const activeFilter = PUBLIC_LIBRARY_FILTERS.has(rawFilter) ? rawFilter : "all";
  const search = (searchParams.get("q") || "").trim().slice(0, 100);
  const normalizedSearch = search.toLocaleLowerCase("es-ES");
  const requestedPage = Number.parseInt(searchParams.get("page") || "1", 10);

  useEffect(() => {
    if (!validUserId || isAuthLoading) return undefined;

    const controller = new AbortController();
    const key = requestKey;
    const snapshot = getSessionSnapshot();
    const hadStoredToken = Boolean(getStoredAccessToken());
    let active = true;
    const failureContext = { key, signal: controller.signal, get active() { return active; }, snapshot, hadStoredToken, handleUnauthorized, setRetryKey, setViewState };

    async function load() {
      let profile;
      try {
        profile = await getProfile(userId, { signal: controller.signal });
      } catch (error) {
        setProfileLoadFailure(error, failureContext);
        return;
      }

      if (!active || controller.signal.aborted) return;
      const isOwnerNow = Boolean(viewerId && viewerId === profile.id);
      if (profile.profile_visibility === "private" && !isOwnerNow) {
        setViewState({ key, status: "private", profile, data: null, error: null });
        return;
      }

      try {
        const data = await loadAllLibrary(userId, { signal: controller.signal });
        if (!active || controller.signal.aborted) return;
        setViewState({ key, status: "success", profile, data, error: null });
      } catch (error) {
        setLibraryLoadFailure(error, profile, failureContext);
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [validUserId, isAuthLoading, userId, requestKey, viewerId, getSessionSnapshot, handleUnauthorized]);

  const handleRetry = useCallback(() => setRetryKey((current) => current + 1), []);

  const filteredItems = useMemo(() => {
    if (!currentView.data) return [];
    return currentView.data.items.filter((entry) => matchesFilter(entry, activeFilter, normalizedSearch));
  }, [currentView.data, activeFilter, normalizedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / CLIENT_PAGE_SIZE));
  const safePage = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const currentPage = Math.min(safePage, totalPages);
  const visibleItems = useMemo(
    () => filteredItems.slice((currentPage - 1) * CLIENT_PAGE_SIZE, currentPage * CLIENT_PAGE_SIZE),
    [filteredItems, currentPage],
  );

  const setParam = useCallback((name, value, resetPage = true) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value);
      else next.delete(name);
      if (resetPage) next.delete("page");
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const handlePageChange = useCallback((page) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (page > 1) next.set("page", String(page));
      else next.delete("page");
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const coverRequestKey = currentView.status === "success"
    ? `${requestKey}|${activeFilter}|${normalizedSearch}|${currentPage}`
    : "";
  const covers = coverState.key === coverRequestKey ? coverState.items : {};

  useEffect(() => {
    if (!coverRequestKey || visibleItems.length === 0) return undefined;

    const controller = new AbortController();
    const key = coverRequestKey;
    let active = true;

    async function loadCovers() {
      const { seedCovers, missingCovers } = collectCoverRequests(visibleItems);
      setCoverState({ key, items: seedCovers });
      await loadMissingLibraryCovers(missingCovers, {
        key,
        signal: controller.signal,
        isActive: () => active,
        setCoverState,
      });
    }

    void loadCovers();
    return () => {
      active = false;
      controller.abort();
    };
  }, [coverRequestKey, visibleItems]);

  const statusView = renderLibraryStatus({ validUserId, isAuthLoading, currentView, handleRetry });
  if (statusView) return statusView;
  const profile = currentView.profile;
  const data = currentView.data;

  const isOwner = Boolean(viewerId && viewerId === profile.id);
  const username = typeof profile.username === "string" && profile.username.trim() ? profile.username.trim() : "Usuario";
  const backHref = isOwner ? "/profile" : `/users/${encodeURIComponent(profile.id)}`;
  const filterOptions = [
    { key: "all", label: "TODOS", count: data.total },
    ...PUBLIC_LIBRARY_CATEGORIES.map((category) => ({
      key: category.key,
      label: category.label,
      count: data.counts[category.key] ?? 0,
    })),
  ];
  const resultStart = filteredItems.length === 0 ? 0 : (currentPage - 1) * CLIENT_PAGE_SIZE + 1;
  const resultEnd = Math.min(currentPage * CLIENT_PAGE_SIZE, filteredItems.length);

  return <PublicLibraryContent profile={profile} username={username} data={data} isOwner={isOwner} backHref={backHref} filterOptions={filterOptions} activeFilter={activeFilter} setParam={setParam} search={search} resultStart={resultStart} resultEnd={resultEnd} filteredItems={filteredItems} currentPage={currentPage} totalPages={totalPages} visibleItems={visibleItems} covers={covers} handlePageChange={handlePageChange} />;}
