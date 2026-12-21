import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ToastContext } from "./toastContext";
import ToastContainer from "../components/ui/ToastContainer";

const MAX_VISIBLE = 4;
const DEFAULT_DURATION = { success: 4000, info: 4000, warning: 6000, error: 8000 };
let toastSequence = 0;

function nextToastId() {
  toastSequence += 1;
  return `toast-${Date.now()}-${toastSequence}`;
}

function resolveDuration(type, duration) {
  if (duration === 0 || duration === null) return 0;
  const value = Number(duration);
  if (!Number.isFinite(value)) return DEFAULT_DURATION[type];
  return Math.max(0, value);
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const keysRef = useRef(new Map());

  const clearTimer = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (!timer) return;
    window.clearTimeout(timer);
    timersRef.current.delete(id);
  }, []);

  const dismiss = useCallback((id) => {
    clearTimer(id);
    keysRef.current.forEach((toastId, key) => {
      if (toastId === id) keysRef.current.delete(key);
    });
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, [clearTimer]);

  const schedule = useCallback((id, duration) => {
    clearTimer(id);
    if (duration <= 0) return;
    const timer = window.setTimeout(() => dismiss(id), duration);
    timersRef.current.set(id, timer);
  }, [clearTimer, dismiss]);

  const push = useCallback((type, message, options = {}) => {
    const text = typeof message === "string" ? message.trim() : "";
    if (!text) return;

    const title = typeof options.title === "string" && options.title.trim() ? options.title.trim() : "";
    const key = typeof options.dedupeKey === "string" && options.dedupeKey.trim()
      ? options.dedupeKey.trim()
      : `${type}:${title}:${text}`;
    const duration = resolveDuration(type, options.duration);
    const existingId = keysRef.current.get(key);
    const id = existingId ?? nextToastId();
    const toast = { id, key, type, title, message: text, duration };

    keysRef.current.set(key, id);
    setToasts((current) => {
      const next = current.some((item) => item.id === id)
        ? current.map((item) => (item.id === id ? toast : item))
        : [...current, toast];
      const visible = next.slice(-MAX_VISIBLE);
      const visibleIds = new Set(visible.map((item) => item.id));
      keysRef.current.forEach((toastId, mapKey) => {
        if (!visibleIds.has(toastId)) keysRef.current.delete(mapKey);
      });
      return visible;
    });
    schedule(id, duration);
  }, [schedule]);

  useEffect(() => {
    const ids = new Set(toasts.map((toast) => toast.id));
    timersRef.current.forEach((timer, id) => {
      if (ids.has(id)) return;
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    });
  }, [toasts]);

  useEffect(() => () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
    keysRef.current.clear();
  }, []);

  const api = useMemo(() => ({
    success: (message, options) => push("success", message, options),
    error: (message, options) => push("error", message, options),
    warning: (message, options) => push("warning", message, options),
    info: (message, options) => push("info", message, options),
    dismiss,
  }), [dismiss, push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
