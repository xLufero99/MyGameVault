import { useEffect, useId, useRef, useState } from 'react';
import { getOptimizedRawgImage } from '../../utils/images.js';

const SWIPE_THRESHOLD = 40;

function normalizeImages(images) {
  if (!Array.isArray(images)) return [];
  const seen = new Set();
  const normalized = [];
  for (const item of images) {
    const src = typeof item === 'string' ? item : item?.image;
    if (typeof src !== 'string' || !src.trim()) continue;
    const key = item?.id != null ? `id:${item.id}` : `src:${src}`;
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({ id: item?.id ?? src, src });
  }
  return normalized;
}

function wrapIndex(index, total) {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

function getFocusable(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true');
}



function LightboxThumb({ src, index, active, onSelect }) {
  const [failedOptimized, setFailedOptimized] = useState(false);
  const [failedOriginal, setFailedOriginal] = useState(false);
  const optimized = getOptimizedRawgImage(src, 200);
  const displaySrc = !failedOptimized ? optimized : src;
  const showPlaceholder = failedOriginal || typeof src !== 'string' || !src.trim();

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Ver captura ${index + 1}`}
      aria-current={active ? 'true' : undefined}
      className={`aspect-video h-14 w-auto shrink-0 overflow-hidden border-2 bg-black/50 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:h-16 ${active ? 'border-vault-primary shadow-[0_0_0_1px_var(--color-vault-primary)] opacity-100' : 'border-vault-border opacity-85 hover:opacity-100 hover:border-vault-cyan'}`}
    >
      {showPlaceholder ? (
        <div className="flex h-full w-full items-center justify-center bg-vault-card/60 text-vault-muted" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="5" width="18" height="14" rx="1" />
            <circle cx="8.5" cy="9.5" r="1" />
            <path d="M21 16l-5.2-5.2a1 1 0 0 0-1.42 0L5 20" />
          </svg>
        </div>
      ) : (
        <img
          src={displaySrc}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          draggable={false}
          onError={() => {
            if (!failedOptimized && displaySrc !== src) {
              setFailedOptimized(true);
              return;
            }
            setFailedOriginal(true);
          }}
        />
      )}
    </button>
  );
}
export default function ScreenshotLightbox({ images, initialIndex = 0, gameName = 'videojuego', onClose }) {
  const items = normalizeImages(images);
  const total = items.length;
  const [index, setIndex] = useState(() => wrapIndex(initialIndex, Math.max(total, 1)));
  const [loadState, setLoadState] = useState({ key: '', status: 'loading', useOriginal: false });
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const touchRef = useRef(null);
  const titleId = useId();

  const safeIndex = total > 0 ? wrapIndex(index, total) : 0;
  const current = total > 0 ? items[safeIndex] : null;
  const loadKey = current ? `${safeIndex}|${current.src}` : '';
  const activeLoad = loadState.key === loadKey ? loadState : { key: loadKey, status: 'loading', useOriginal: false };
  const currentSrc = current
    ? (activeLoad.useOriginal ? current.src : getOptimizedRawgImage(current.src, 1280))
    : '';
  const showNav = total > 1;

  useEffect(() => {
    if (total <= 1) return undefined;
    const prev = items[wrapIndex(safeIndex - 1, total)];
    const next = items[wrapIndex(safeIndex + 1, total)];
    const urls = [prev?.src, next?.src].filter(Boolean).map((src) => getOptimizedRawgImage(src, 1280));
    const preloaded = urls.map((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      return img;
    });
    return () => {
      for (const img of preloaded) img.src = '';
    };
  }, [items, safeIndex, total]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousActive = document.activeElement;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      (closeRef.current || dialogRef.current)?.focus?.();
    }, 0);

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
        return;
      }
      if (event.key === 'ArrowLeft' && showNav) {
        event.preventDefault();
        setIndex((value) => wrapIndex(value - 1, total));
        return;
      }
      if (event.key === 'ArrowRight' && showNav) {
        event.preventDefault();
        setIndex((value) => wrapIndex(value + 1, total));
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = getFocusable(dialogRef.current);
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus?.();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousActive && typeof previousActive.focus === 'function') {
        previousActive.focus();
      }
    };
  }, [onClose, showNav, total]);

  function goPrev() {
    if (!showNav) return;
    setIndex((value) => wrapIndex(value - 1, total));
  }

  function goNext() {
    if (!showNav) return;
    setIndex((value) => wrapIndex(value + 1, total));
  }

  function handleTouchStart(event) {
    if (!showNav || event.touches.length !== 1) {
      touchRef.current = null;
      return;
    }
    const touch = event.touches[0];
    touchRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event) {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start || !showNav || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    if (dx < 0) goNext();
    else goPrev();
  }

  function handleImageError() {
    if (!activeLoad.useOriginal && currentSrc !== current?.src) {
      setLoadState({ key: loadKey, status: 'loading', useOriginal: true });
      return;
    }
    setLoadState({ key: loadKey, status: 'error', useOriginal: activeLoad.useOriginal });
  }

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/92 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="mx-auto flex h-full w-full max-w-7xl flex-col outline-none"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p id={titleId} className="font-pixel text-vault-primary" style={{ fontSize: '0.72rem', letterSpacing: '0.08em' }}>
              CAPTURAS
            </p>
            <p className="mt-1 truncate font-mono-custom text-xs text-vault-muted">
              {gameName} <span className="text-vault-cyan">[{safeIndex + 1} / {total}]</span>
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor de capturas"
            className="shrink-0 border border-vault-primary bg-vault-card/80 px-3 py-2 font-mono-custom text-xs text-vault-primary transition-colors hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
          >
            X CERRAR
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center border border-vault-border bg-vault-card/30 px-2 py-2 sm:px-14">
          {showNav && (
            <button
              type="button"
              onClick={goPrev}
              aria-label="Captura anterior"
              className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 border border-vault-primary bg-black/70 px-3 py-4 font-mono-custom text-sm text-vault-primary transition-colors hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:block"
            >
              &lt;
            </button>
          )}

          <div
            className="flex h-full w-full items-center justify-center"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={() => { touchRef.current = null; }}
          >
            {activeLoad.status === 'loading' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <p className="border border-vault-border bg-black/60 px-3 py-2 font-mono-custom text-xs text-vault-muted" aria-live="polite">
                  CARGANDO CAPTURA...
                </p>
              </div>
            )}
            {activeLoad.status === 'error' ? (
              <div className="max-w-md border border-vault-red/70 bg-black/60 p-5 text-center" role="status" aria-live="polite">
                <p className="font-mono-custom text-sm text-vault-red">NO SE PUDO CARGAR ESTA CAPTURA.</p>
                <p className="mt-2 font-mono-custom text-xs text-vault-muted">Puedes usar las flechas o miniaturas para ver otras.</p>
              </div>
            ) : (
              <img
                key={currentSrc}
                src={currentSrc}
                alt={`Captura ${safeIndex + 1} de ${total} de ${gameName}`}
                className={`max-h-[62vh] w-auto max-w-full select-none object-contain sm:max-h-[72vh] ${activeLoad.status === 'loaded' ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150 motion-reduce:transition-none`}
                onLoad={() => setLoadState({ key: loadKey, status: 'loaded', useOriginal: activeLoad.useOriginal })}
                onError={handleImageError}
                draggable={false}
              />
            )}
          </div>

          {showNav && (
            <button
              type="button"
              onClick={goNext}
              aria-label="Captura siguiente"
              className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 border border-vault-primary bg-black/70 px-3 py-4 font-mono-custom text-sm text-vault-primary transition-colors hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:block"
            >
              &gt;
            </button>
          )}
        </div>

        {showNav && (
          <div className="mt-3 flex items-center justify-between gap-3 sm:hidden">
            <button type="button" onClick={goPrev} aria-label="Captura anterior" className="min-w-24 border border-vault-primary bg-vault-card/70 px-3 py-2 font-mono-custom text-xs text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">&lt; ANTERIOR</button>
            <span className="font-mono-custom text-xs text-vault-muted">{safeIndex + 1} / {total}</span>
            <button type="button" onClick={goNext} aria-label="Captura siguiente" className="min-w-24 border border-vault-primary bg-vault-card/70 px-3 py-2 font-mono-custom text-xs text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">SIGUIENTE &gt;</button>
          </div>
        )}

        {showNav && (
          <div className="mt-3 border-t border-vault-border/70 pt-3">
            <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Miniaturas de capturas">
              {items.map((item, itemIndex) => {
                const active = itemIndex === safeIndex;
                return (
                  <LightboxThumb
                    key={item.id ?? `${item.src}-${itemIndex}`}
                    src={item.src}
                    index={itemIndex}
                    active={active}
                    onSelect={() => setIndex(itemIndex)}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
