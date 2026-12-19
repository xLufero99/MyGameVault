export function FilterAccordionSection({
  id,
  title,
  color = 'text-vault-primary',
  isOpen,
  activeCount = 0,
  onToggle,
  children,
}) {
  const contentId = `${id}-content`;
  return (
    <div className="border border-vault-border bg-vault-card/40">
      <button
        type="button"
        id={id}
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-vault-card2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
      >
        <span className={`font-pixel ${color}`} style={{ fontSize: '0.55rem', letterSpacing: '0.08em' }}>
          <span aria-hidden="true">&gt; </span>
          {title}
          {activeCount > 0 && (
            <span className="ml-2 font-mono-custom text-vault-text" style={{ fontSize: '0.58rem' }}>
              ({activeCount})
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className={`font-mono-custom text-vault-muted transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
          style={{ fontSize: '0.7rem' }}
        >
          v
        </span>
      </button>
      <div
        id={contentId}
        role="region"
        aria-labelledby={id}
        className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-vault-border px-3 py-3">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function ActiveFilterChip({ label, onRemove }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex max-w-full items-center gap-2 border border-vault-primary/60 bg-vault-primary/10 px-2 py-1 text-left font-mono-custom text-vault-text transition-colors hover:border-vault-red hover:text-vault-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
      style={{ fontSize: '0.6rem' }}
      aria-label={`Quitar filtro ${label}`}
      title={`Quitar filtro ${label}`}
    >
      <span className="min-w-0 break-words">{label}</span>
      <span aria-hidden="true" className="shrink-0">X</span>
    </button>
  );
}
