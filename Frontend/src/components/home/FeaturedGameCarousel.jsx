import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { ScoreBadge } from "../ui/ScoreBar.jsx";
import { getOptimizedRawgImage } from "../../utils/images.js";

const AUTO_INTERVAL_MS = 8000;
const READY_WAIT_MS = 1500;

function formatMembers(n) {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
  return String(n);
}

function subscribeReducedMotion(callback) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", callback);
    return () => media.removeEventListener("change", callback);
  }
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotionSnapshot, getReducedMotionServerSnapshot);
}

function normalizeImageUrl(url) {
  return typeof url === "string" && url.trim() ? url.trim() : "";
}

function resolveCoverSource(raw, optimized, failed) {
  const failedForCurrent = failed.raw === raw && failed.optimized === optimized;
  const failedOptimized = failedForCurrent && failed.optimizedSrc === optimized;
  const failedRaw = failedForCurrent && failed.rawSrc === raw;
  if (!raw || failedRaw) return "";
  return failedOptimized && optimized !== raw ? raw : (optimized || raw);
}

function nextFailedSources(current, raw, optimized, src) {
  const same = current.raw === raw && current.optimized === optimized;
  const prevOptimized = same ? current.optimizedSrc : "";
  const prevRaw = same ? current.rawSrc : "";
  if (src === optimized && optimized !== raw) return { raw, optimized, optimizedSrc: optimized, rawSrc: prevRaw };
  return { raw, optimized, optimizedSrc: prevOptimized, rawSrc: raw };
}

function CoverImage({ game, isActive, shouldLoad, reducedMotion, onStatus }) {
  const raw = normalizeImageUrl(game?.cover);
  const optimized = raw ? getOptimizedRawgImage(raw, 1280) : "";
  const [failed, setFailed] = useState({ raw: "", optimized: "", optimizedSrc: "", rawSrc: "" });

  const src = resolveCoverSource(raw, optimized, failed);
  const failedRaw = failed.raw === raw && failed.optimized === optimized && failed.rawSrc === raw;
  const failedOptimized = failed.raw === raw && failed.optimized === optimized && failed.optimizedSrc === optimized;
  const showImage = Boolean(src) && shouldLoad;

  useEffect(() => {
    if (!raw) {
      onStatus?.(game?.id, "missing");
      return;
    }
    if (!shouldLoad) return;
    if (failedRaw || (failedOptimized && optimized === raw)) {
      onStatus?.(game?.id, "error");
      return;
    }
    onStatus?.(game?.id, "loading");
  }, [raw, shouldLoad, failedRaw, failedOptimized, optimized, onStatus, game?.id]);

  return (
    <div
      className={`absolute inset-0 transition-opacity ${reducedMotion ? "duration-0" : "duration-[500ms] ease-out"} ${isActive ? "opacity-100" : "opacity-0"}`}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: "brightness(0.3) saturate(0.6)" }}
          loading={isActive ? "eager" : "lazy"}
          fetchPriority={isActive ? "high" : "auto"}
          decoding="async"
          onLoad={() => onStatus?.(game?.id, "loaded")}
          onError={() => setFailed((current) => nextFailedSources(current, raw, optimized, src))}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 20% 20%, rgba(224,64,251,0.28), transparent 50%), radial-gradient(ellipse at 80% 30%, rgba(0,229,255,0.16), transparent 45%), linear-gradient(180deg, #18182a 0%, #08080f 100%)",
          }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-vault-bg via-vault-bg/70 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-vault-bg via-transparent to-transparent" />
    </div>
  );
}

export default function FeaturedGameCarousel({ games = [] }) {
  const safeGames = useMemo(() => (Array.isArray(games) ? games.filter(Boolean).slice(0, 6) : []), [games]);
  const reducedMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => safeGames.length > 1 && !getReducedMotionSnapshot());
  const [hasFocusWithin, setHasFocusWithin] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(() =>
    typeof document !== "undefined" ? document.visibilityState === "hidden" : false
  );
  const [imageStatusById, setImageStatusById] = useState({});
  const [navTick, setNavTick] = useState(0);
  const rootRef = useRef(null);
  const preloadRef = useRef(new Map());

  const total = safeGames.length;
  const safeIndex = total === 0 ? 0 : Math.min(activeIndex, total - 1);
  const activeGame = safeGames[safeIndex] ?? null;
  const showControls = total > 1;

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const onVisibility = () => setIsDocumentHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const canAutoAdvance = showControls && isPlaying && !hasFocusWithin && !isDocumentHidden;

  useEffect(() => {
    if (!canAutoAdvance) return undefined;

    let cancelled = false;
    let waitTimer = 0;
    let fallbackTimer = 0;
    let intervalId = 0;

    const nextIndex = (safeIndex + 1) % total;
    const nextGame = safeGames[nextIndex];
    const nextId = nextGame?.id;
    const nextStatus = nextId == null ? "missing" : (imageStatusById[nextId] || preloadRef.current.get(nextId) || "idle");
    const nextReady = nextStatus === "loaded" || nextStatus === "error" || nextStatus === "missing" || !normalizeImageUrl(nextGame?.cover);

    const advance = () => {
      if (cancelled) return;
      setActiveIndex((current) => (current + 1) % total);
    };

    intervalId = window.setInterval(() => {
      if (cancelled) return;
      if (nextReady) {
        advance();
        return;
      }
      fallbackTimer = window.setTimeout(advance, READY_WAIT_MS);
      waitTimer = window.setInterval(() => {
        const status = nextId == null ? "missing" : (preloadRef.current.get(nextId) || imageStatusById[nextId] || "idle");
        if (status === "loaded" || status === "error" || status === "missing") {
          window.clearInterval(waitTimer);
          waitTimer = 0;
          window.clearTimeout(fallbackTimer);
          fallbackTimer = 0;
          advance();
        }
      }, 120);
    }, AUTO_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.clearInterval(waitTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [canAutoAdvance, total, safeIndex, safeGames, imageStatusById, navTick]);

  const markStatus = useCallback((id, status) => {
    if (id === undefined || id === null || id === "") return;
    preloadRef.current.set(id, status);
    setImageStatusById((current) => (current[id] === status ? current : { ...current, [id]: status }));
  }, []);

  useEffect(() => {
    if (total <= 1 || typeof window === "undefined") return undefined;
    const nextIndex = (safeIndex + 1) % total;
    const next = safeGames[nextIndex];
    if (!next) return undefined;
    const nextId = next.id;
    const raw = normalizeImageUrl(next.cover);
    if (!raw) {
      preloadRef.current.set(nextId, "missing");
      return undefined;
    }

    const optimized = getOptimizedRawgImage(raw, 1280);
    const primary = optimized || raw;
    const existing = preloadRef.current.get(nextId);
    if (existing === "loaded" || existing === "loading" || existing === "error" || existing === "missing") return undefined;

    let cancelled = false;
    const image = new Image();
    image.decoding = "async";
    preloadRef.current.set(nextId, "loading");

    const tryOriginal = () => {
      if (cancelled) return;
      if (!raw || raw === primary) {
        markStatus(nextId, "error");
        return;
      }
      const fallback = new Image();
      fallback.decoding = "async";
      fallback.onload = () => { if (!cancelled) markStatus(nextId, "loaded"); };
      fallback.onerror = () => { if (!cancelled) markStatus(nextId, "error"); };
      fallback.src = raw;
    };

    image.onload = () => { if (!cancelled) markStatus(nextId, "loaded"); };
    image.onerror = tryOriginal;
    image.src = primary;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [safeGames, safeIndex, total, markStatus]);

  const goTo = useCallback((index) => {
    if (total <= 0) return;
    const next = ((index % total) + total) % total;
    setActiveIndex(next);
    setNavTick((current) => current + 1);
  }, [total]);

  const goPrev = useCallback(() => {
    goTo(safeIndex - 1);
  }, [goTo, safeIndex]);

  const goNext = useCallback(() => {
    goTo(safeIndex + 1);
  }, [goTo, safeIndex]);

  const handleKeyDown = useCallback((event) => {
    if (total <= 1) return;
    if (event.target instanceof HTMLElement) {
      const tag = event.target.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || event.target.isContentEditable) return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  }, [goPrev, goNext, total]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const onFocusIn = () => setHasFocusWithin(true);
    const onFocusOut = (event) => {
      const nextTarget = event.relatedTarget;
      if (nextTarget instanceof Node && root.contains(nextTarget)) return;
      setHasFocusWithin(false);
    };
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("keydown", handleKeyDown);
    return () => {
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleKeyDown]);

  if (!activeGame) return null;

  const activeLabel = `Juego destacado ${safeIndex + 1} de ${total}`;

  return (
    <section
      ref={rootRef}
      className="relative overflow-hidden scanlines"
      aria-roledescription="carrusel"
      aria-label="Juegos destacados"
    >
      <div className="absolute inset-0 bg-vault-card2" aria-hidden="true">
        {safeGames.map((game, index) => {
          const status = imageStatusById[game.id];
          const shouldLoad = index === safeIndex || status === "loaded" || status === "error";
          return (
            <CoverImage
              key={game.id ?? `${game.title}-${index}`}
              game={game}
              isActive={index === safeIndex}
              shouldLoad={shouldLoad}
              reducedMotion={reducedMotion}
              onStatus={markStatus}
            />
          );
        })}
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 md:py-24">
        <div className="max-w-xl min-h-[320px] sm:min-h-[340px] md:min-h-[360px]">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 bg-vault-primary" style={{ boxShadow: "0 0 8px #e040fb" }} aria-hidden="true" />
            <span className="font-mono-custom text-vault-primary" style={{ fontSize: "0.65rem", letterSpacing: "0.12em", textShadow: "0 0 10px rgba(224,64,251,0.7)" }}>
              JUEGO DESTACADO
            </span>
            {showControls && (
              <span className="ml-2 font-mono-custom text-vault-muted" style={{ fontSize: "0.62rem" }} aria-live="polite">
                {safeIndex + 1}/{total}
              </span>
            )}
          </div>

          <div className="relative">
            {safeGames.map((game, index) => {
              const isActive = index === safeIndex;
              const genres = Array.isArray(game.genre) ? game.genre : [];
              const description = typeof game.description === "string" && game.description.trim()
                ? game.description.trim()
                : "Descubre información, géneros y plataformas de este videojuego.";
              return (
                <div
                  key={game.id ?? `${game.title}-slide-${index}`}
                  className={`${isActive ? "relative" : "absolute inset-0"} transition-opacity ${reducedMotion ? "duration-0" : "duration-[500ms] ease-out"} ${isActive ? "opacity-100" : "opacity-0 pointer-events-none"}`}
                  aria-hidden={isActive ? undefined : true}
                  inert={!isActive ? true : undefined}
                >
                  <h2
                    className="text-4xl md:text-5xl font-bold mb-3 leading-tight text-vault-text"
                    style={{ textShadow: "0 2px 20px rgba(0,0,0,0.8)" }}
                  >
                    {game.title}
                  </h2>

                  <div className="flex items-center gap-3 mb-4 flex-wrap">
                    <ScoreBadge score={game.score} size="sm" maxScore={5} />
                    {game.year ? (
                      <span className="font-mono-custom text-vault-muted" style={{ fontSize: "0.7rem" }}>
                        {game.year}
                      </span>
                    ) : null}
                    {genres.slice(0, 2).map((genre) => (
                      <span key={genre} className="text-xs px-2 py-0.5 border border-vault-border bg-vault-card2/80 text-vault-muted">
                        {genre}
                      </span>
                    ))}
                    <span className="font-mono-custom text-vault-muted" style={{ fontSize: "0.7rem" }}>
                      {formatMembers(Number.isFinite(game.members) ? game.members : 0)} miembros
                    </span>
                  </div>

                  <p className="text-sm text-[#a0a0b8] mb-6 leading-relaxed max-w-md min-h-[3.75rem]">
                    {description.length > 160 ? `${description.slice(0, 160)}...` : description}
                  </p>

                  <div className="flex items-center gap-3 flex-wrap">
                    <Link
                      to={`/games/${game.id}`}
                      tabIndex={isActive ? 0 : -1}
                      className="inline-flex items-center px-5 py-2.5 font-medium border transition-all duration-200 hover:shadow-primary bg-vault-primary border-vault-primary text-vault-bg font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                      style={{ fontSize: "0.7rem", letterSpacing: "0.06em", boxShadow: "0 0 16px rgba(224,64,251,0.4)" }}
                    >
                      <span aria-hidden="true" className="mr-2">►</span>VER JUEGO
                    </Link>
                    <Link
                      to={`/games/${game.id}`}
                      tabIndex={isActive ? 0 : -1}
                      className="inline-flex items-center px-5 py-2.5 border border-vault-border text-vault-muted hover:border-vault-cyan hover:text-vault-cyan transition-all duration-200 font-mono-custom focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                      style={{ fontSize: "0.7rem", letterSpacing: "0.06em" }}
                    >
                      + AÑADIR A LISTA
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {showControls && (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={goPrev}
                className="inline-flex h-10 w-10 items-center justify-center border border-vault-border bg-vault-card/80 text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                aria-label="Juego destacado anterior"
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                onClick={goNext}
                className="inline-flex h-10 w-10 items-center justify-center border border-vault-border bg-vault-card/80 text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                aria-label="Siguiente juego destacado"
              >
                <span aria-hidden="true">›</span>
              </button>
              <button
                type="button"
                onClick={() => { setIsPlaying((current) => !current); setNavTick((current) => current + 1); }}
                className="inline-flex h-10 items-center justify-center border border-vault-border bg-vault-card/80 px-3 font-mono-custom text-vault-muted transition-colors hover:border-vault-cyan hover:text-vault-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                aria-label={isPlaying ? "Pausar carrusel" : "Reproducir carrusel"}
                aria-pressed={!isPlaying}
                style={{ fontSize: "0.62rem", letterSpacing: "0.06em" }}
              >
                {isPlaying ? "PAUSAR" : "REPRODUCIR"}
              </button>

              <div className="ml-1 flex items-center gap-2" aria-label="Seleccionar juego destacado">
                {safeGames.map((game, index) => {
                  const isActive = index === safeIndex;
                  return (
                    <button
                      key={game.id ?? `${game.title}-indicator-${index}`}
                      type="button"
                      onClick={() => goTo(index)}
                      className={`h-3.5 w-3.5 border transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:h-3 sm:w-3 ${isActive ? "border-vault-primary bg-vault-primary" : "border-vault-muted/70 bg-transparent hover:border-vault-cyan"}`}
                      style={isActive ? { boxShadow: "0 0 8px rgba(224,64,251,0.9)" } : undefined}
                      aria-label={`Ir al juego destacado ${index + 1}: ${game.title}`}
                      aria-current={isActive ? "true" : undefined}
                    />
                  );
                })}
              </div>
              <span className="sr-only" aria-live="polite">{activeLabel}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
