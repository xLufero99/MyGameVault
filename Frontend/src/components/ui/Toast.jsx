const TOAST_META = {
  success: { label: "Guardado", glyph: "✓" },
  error: { label: "Error", glyph: "×" },
  warning: { label: "Atención", glyph: "!" },
  info: { label: "Aviso", glyph: "i" },
};

export default function Toast({ toast, onDismiss }) {
  const meta = TOAST_META[toast.type] ?? TOAST_META.info;
  const title = toast.title || meta.label;
  const role = toast.type === "error" || toast.type === "warning" ? "alert" : "status";

  return (
    <div className={`toast toast--${toast.type}`} role={role} aria-atomic="true">
      <span className="toast__glyph" aria-hidden="true">{meta.glyph}</span>
      <div className="toast__body">
        <p className="toast__title">{title}</p>
        <p className="toast__message">{toast.message}</p>
      </div>
      <button
        type="button"
        className="toast__close"
        onClick={() => onDismiss(toast.id)}
        aria-label={`Cerrar notificación: ${title}`}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
