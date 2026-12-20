import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { getDiscoverGame } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";
import { getStoredAccessToken } from "../../services/auth";
import { getUserLibrary, isValidUserId, PUBLIC_LIBRARY_CATEGORIES } from "../../services/profile";
import { getOptimizedRawgImage } from "../../utils/images";

const PREVIEW_PAGE_SIZE = 100;
const MAX_PREVIEW_PAGES = 5;
const MAX_PER_CATEGORY = 5;
const COVER_CONCURRENCY = 4;

const INITIAL_LIBRARY_STATE = { key: null, status: "loading", data: null, error: null };
const INITIAL_COVER_STATE = { key: null, items: {} };

function formatCount(value) {
  return typeof value === "number" && Number.isFinite(value) ? value.toLocaleString("es-ES") : "0";
}

function matchesCategory(entry, category) {
  if (category.key === "reviewed") return entry.reviewed === true;
  return category.status === null ? entry.favorite === true : entry.status === category.status;
}

function isPreviewComplete(items, counts) {
  return PUBLIC_LIBRARY_CATEGORIES.every((category) => {
    const target = Math.min(MAX_PER_CATEGORY, counts[category.key] ?? 0);
    if (target === 0) return true;
    return items.filter((entry) => matchesCategory(entry, category)).length >= target;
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

function libraryHref(profileUserId, isOwner, filter = "all") {
  const base = isOwner ? "/vault" : `/users/${encodeURIComponent(profileUserId)}/library`;
  if (isOwner || filter === "all") return base;
  return `${base}?filter=${encodeURIComponent(filter)}`;
}

function pickCoverUrl(game) {
  if (!game || typeof game !== "object") return "";
  for (const candidate of [game.background_image, game.background_image_additional]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

function isRequestCancelled(error, signal, active) {
  return !active || signal.aborted || error?.isAborted || error?.name === "AbortError";
}

function retryAfterUnauthorized(error, snapshot, hadStoredToken, handleUnauthorized, setRetryKey) {
  if (error?.status !== 401 || !handleUnauthorized(snapshot) || !hadStoredToken) return false;
  setRetryKey((current) => current + 1);
  return true;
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

async function loadPreviewLibrary(userId, { signal }) {
  let firstPage = null;
  let items = [];
  let pagesFetched = 0;

  for (let page = 1; page <= MAX_PREVIEW_PAGES; page += 1) {
    const response = await getUserLibrary(userId, { page, size: PREVIEW_PAGE_SIZE, signal });
    if (!firstPage) firstPage = response;
    items = items.concat(response.items);
    pagesFetched = page;
    if (response.pages <= page) break;
    if (isPreviewComplete(items, response.counts)) break;
  }

  if (!firstPage) throw new Error("La respuesta del servidor no es válida.");
  return { ...firstPage, items, pagesFetched, hasMore: firstPage.pages > pagesFetched };
}

function collectVisibleEntries(items) {
  const seen = new Set();
  return PUBLIC_LIBRARY_CATEGORIES
    .flatMap((category) => items.filter((entry) => matchesCategory(entry, category)).slice(0, MAX_PER_CATEGORY))
    .filter((entry) => {
      const key = coverKey(entry);
      if (key === null || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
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

async function loadMissingPreviewCovers(entries, { key, signal, isActive, setCoverState }) {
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

export function LibraryCover({ entry, coverUrl }) {
  const [failedSources, setFailedSources] = useState([]);
  const title = typeof entry?.title === "string" && entry.title.trim() ? entry.title.trim() : "Juego sin título";
  const fallbackInitial = title.charAt(0).toUpperCase() || "?";
  const original = typeof coverUrl === "string" ? coverUrl.trim() : "";
  const optimized = original ? getOptimizedRawgImage(original) : "";
  const candidates = [...new Set([optimized, original].filter(Boolean))];
  const src = candidates.find((candidate) => !failedSources.includes(candidate)) || "";

  const handleError = useCallback(() => {
    if (!src) return;
    setFailedSources((current) => (current.includes(src) ? current : [...current, src]));
  }, [src]);

  return (
    <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-vault-border bg-vault-card2">
      {src ? (
        <img
          key={src}
          src={src}
          alt={`Portada de ${title}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] group-focus-visible:scale-[1.03]"
          onError={handleError}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(180deg,rgba(32,32,48,0.95),rgba(18,18,30,0.98))]">
          <span className="font-pixel text-base text-vault-muted sm:text-lg" aria-hidden="true">{fallbackInitial}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-vault-bg/90 to-transparent" aria-hidden="true" />
    </div>
  );
}

function PreviewCard({ entry, coverUrl }) {
  const title = typeof entry.title === "string" && entry.title.trim() ? entry.title.trim() : "Juego sin título";
  const path = gamePath(entry);
  const content = (
    <>
      <LibraryCover entry={entry} coverUrl={coverUrl} />
      <div className="min-w-0 bg-vault-card p-2">
        <h4 className="line-clamp-2 min-h-[2rem] text-[0.72rem] font-semibold leading-tight text-vault-text transition-colors group-hover:text-vault-primary group-focus-visible:text-vault-primary sm:text-[0.76rem]">
          {title}
        </h4>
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

function CategorySection({ definition, entries, count, covers, href, isPrivate = false }) {
  const games = entries.slice(0, MAX_PER_CATEGORY);
  const emptyMessage = count > 0
    ? "Abre la lista completa para ver estos juegos."
    : "Todavía no hay juegos en esta categoría.";
  return (
    <section className="border-t border-vault-border pt-4 first:border-t-0 first:pt-0" aria-labelledby={`profile-library-${definition.key}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 id={`profile-library-${definition.key}`} className="flex min-w-0 items-center gap-2.5 font-pixel text-[0.62rem] leading-[1.8] tracking-[0.08em] text-vault-text sm:text-[0.68rem]">
          <span className={`inline-block h-2 w-2 shrink-0 ${definition.indicator}`} style={{ backgroundColor: "currentColor", boxShadow: `0 0 8px ${definition.glow}` }} aria-hidden="true" />
          <span className="truncate">{definition.label}</span>
          <span className="font-mono-custom text-[0.66rem] text-vault-muted sm:text-[0.72rem]">{formatCount(count)}</span>
        </h3>
        <Link
          to={href}
          className="inline-flex items-center py-1 font-mono-custom text-[0.66rem] text-vault-primary transition-colors hover:text-vault-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:text-[0.72rem]"
        >
          {definition.key === "favorites" ? "VER FAVORITOS" : "VER LISTA"} <span aria-hidden="true">&gt;</span>
        </Link>
      </div>
      {isPrivate && (
        <p className="border border-vault-border/80 bg-vault-bg/40 px-3 py-3 font-mono-custom text-xs leading-relaxed text-vault-muted">PRIVADO · {formatCount(count)} juegos reseñados</p>
      )}
      {!isPrivate && games.length === 0 && (
        <p className="border border-vault-border/80 bg-vault-bg/40 px-3 py-3 font-mono-custom text-xs leading-relaxed text-vault-muted">
          {emptyMessage}
        </p>
      )}
      {!isPrivate && games.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
          {games.map((entry) => (
            <PreviewCard key={coverKey(entry) ?? entry.game_id} entry={entry} coverUrl={covers[coverKey(entry)] ?? entry.cover_url} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function ProfileLibraryPreview({ profileUserId = null, isOwner = true }) {
  const { user, getSessionSnapshot, handleUnauthorized } = useAuth();
  const viewerId = typeof user?.id === "string" ? user.id : "";
  const [retryKey, setRetryKey] = useState(0);
  const [libraryState, setLibraryState] = useState(INITIAL_LIBRARY_STATE);
  const [coverState, setCoverState] = useState(INITIAL_COVER_STATE);

  const validUserId = isValidUserId(profileUserId);
  const requestKey = validUserId ? `${profileUserId.trim()}|${viewerId || "guest"}|${retryKey}` : "";
  const currentState = libraryState.key === requestKey
    ? libraryState
    : { key: requestKey, status: "loading", data: null, error: null };
  const covers = coverState.key === requestKey ? coverState.items : {};

  useEffect(() => {
    if (!requestKey) return undefined;

    const controller = new AbortController();
    const key = requestKey;
    const snapshot = getSessionSnapshot();
    const hadStoredToken = Boolean(getStoredAccessToken());
    let active = true;

    async function load() {
      try {
        const data = await loadPreviewLibrary(profileUserId.trim(), { signal: controller.signal });
        if (!active || controller.signal.aborted) return;
        setLibraryState({ key, status: "success", data, error: null });

        const visibleEntries = collectVisibleEntries(data.items);
        const { seedCovers, missingCovers } = collectCoverRequests(visibleEntries);
        setCoverState({ key, items: seedCovers });
        await loadMissingPreviewCovers(missingCovers, {
          key,
          signal: controller.signal,
          isActive: () => active,
          setCoverState,
        });
      } catch (error) {
        if (isRequestCancelled(error, controller.signal, active)) return;
        if (retryAfterUnauthorized(error, snapshot, hadStoredToken, handleUnauthorized, setRetryKey)) return;
        if (error?.status === 403) {
          setLibraryState({ key, status: "restricted", data: null, error: null });
          return;
        }
        setLibraryState({
          key,
          status: "error",
          data: null,
          error: error?.message || "No se pudo cargar la biblioteca. Inténtalo de nuevo.",
        });
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [requestKey, profileUserId, getSessionSnapshot, handleUnauthorized]);

  const handleRetry = useCallback(() => setRetryKey((current) => current + 1), []);

  const categories = useMemo(() => {
    const data = currentState.data;
    if (!data) return [];
    return PUBLIC_LIBRARY_CATEGORIES.map((definition) => ({
      definition,
      entries: data.items.filter((entry) => matchesCategory(entry, definition)).slice(0, MAX_PER_CATEGORY),
      count: data.counts[definition.key] ?? 0,
    }));
  }, [currentState.data]);

  if (!validUserId || currentState.status === "restricted") return null;

  const title = isOwner ? "TU BIBLIOTECA" : "BIBLIOTECA";
  const emptyMessage = isOwner ? "Todavía no tienes juegos en tu biblioteca." : "Este usuario todavía no tiene juegos en su biblioteca.";
  const hasLibrary = (currentState.data?.total ?? 0) > 0;

  return (
    <section aria-labelledby="profile-library-preview" className="mt-8 sm:mt-10">
      <div className="mb-4 flex flex-col gap-2 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 font-mono-custom text-[0.68rem] tracking-[0.08em] text-vault-primary sm:text-xs">&gt; BIBLIOTECA</p>
          <h2 id="profile-library-preview" className="font-pixel text-[0.8rem] leading-relaxed tracking-[0.08em] text-vault-cyan [text-shadow:0_0_14px_rgba(0,229,255,0.45)] sm:text-[0.9rem]">{title}</h2>
        </div>
        <Link
          to={libraryHref(profileUserId, isOwner)}
          className="inline-flex items-center self-start py-1 font-mono-custom text-[0.72rem] text-vault-primary transition-colors hover:text-vault-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:text-xs"
        >
          {isOwner ? "VER BIBLIOTECA COMPLETA" : "VER BIBLIOTECA PÚBLICA"} <span aria-hidden="true">&gt;</span>
        </Link>
      </div>

      <div className="border border-vault-border bg-vault-card p-4 sm:p-5">
        {currentState.status === "loading" && (
          <p role="status" aria-live="polite" className="py-6 text-center font-mono-custom text-xs text-vault-muted">CARGANDO BIBLIOTECA...</p>
        )}

        {currentState.status === "error" && (
          <div role="alert" className="border border-vault-red/50 bg-vault-red/10 p-4">
            <p className="font-mono-custom text-xs leading-relaxed text-vault-red">{currentState.error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-3 border border-vault-red/60 px-3 py-2 font-mono-custom text-[0.68rem] text-vault-red transition-colors hover:bg-vault-red/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-red"
            >
              REINTENTAR
            </button>
          </div>
        )}

        {currentState.status === "unavailable" && (
          <div className="border border-vault-border/80 bg-vault-bg/40 p-4">
            <p className="font-mono-custom text-xs leading-relaxed text-vault-muted">La biblioteca de este perfil no está disponible ahora.</p>
          </div>
        )}

        {currentState.status === "success" && !hasLibrary && (
          <div className="py-6 text-center">
            <p className="font-mono-custom text-sm text-vault-muted">{emptyMessage}</p>
            {isOwner && (
              <Link to="/games" className="mt-4 inline-flex items-center border border-vault-primary px-4 py-2.5 font-mono-custom text-[0.72rem] text-vault-primary transition-all hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
                EXPLORAR CATÁLOGO <span aria-hidden="true">&gt;</span>
              </Link>
            )}
          </div>
        )}

        {currentState.status === "success" && hasLibrary && (
          <div className="space-y-5">
            {categories.map(({ definition, entries, count }) => (
              <CategorySection
                key={definition.key}
                definition={definition}
                entries={entries}
                count={count}
                covers={covers}
                href={libraryHref(profileUserId, isOwner, definition.key)}
                isPrivate={definition.key === "reviewed" && currentState.data.reviewed_private}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
