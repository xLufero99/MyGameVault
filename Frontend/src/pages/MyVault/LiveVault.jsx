import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { deleteFromLibrary, getDiscoverGame, getLibrary, updateLibraryEntry } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";
import { filterLibrary, countByStatus, LIBRARY_SORTS, LIBRARY_STATUSES } from "./libraryView";

export default function LiveVault() {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState("updated_desc");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [covers, setCovers] = useState({});

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoading(true);
    getLibrary().then(async (items) => {
      setEntries(items);
      const missingCovers = items.filter((item) => item.external_id && !item.cover_url);
      return Promise.all(missingCovers.map(async (item) => {
        try { const game = await getDiscoverGame(item.external_id); return [item.external_id, game.background_image || null]; }
        catch { return [item.external_id, null]; }
      })).then((fallbackCovers) => setCovers(Object.fromEntries(fallbackCovers)));
    }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [isAuthenticated]);

  const counts = useMemo(
    () => countByStatus(entries),
    [entries],
  );
  const visible = useMemo(() => filterLibrary(entries, { status: filter, query, onlyFavorites, sortBy }), [entries, filter, query, onlyFavorites, sortBy]);
  const hasActiveControls = filter !== "all" || query.trim() || onlyFavorites || sortBy !== "updated_desc";
  const emptyMessage = entries.length ? "No hay juegos que coincidan con tus filtros." : "Aún no tienes juegos en tu biblioteca.";

  async function changeEntry(entry, changes) {
    setSaving(entry.id); setError(""); setNotice("");
    try { const updated = await updateLibraryEntry(entry.id, changes); setEntries((current) => current.map((item) => item.id === entry.id ? { ...item, ...updated } : item)); setNotice("BIBLIOTECA ACTUALIZADA"); }
    catch (e) { setError(e.message); }
    finally { setSaving(null); }
  }

  async function removeEntry(entry) {
    setSaving(entry.id); setError("");
    try { await deleteFromLibrary(entry.id); setEntries((current) => current.filter((item) => item.id !== entry.id)); setNotice("JUEGO ELIMINADO DE LA BIBLIOTECA"); }
    catch (e) { setError(e.message); }
    finally { setSaving(null); }
  }

  function clearControls() {
    setFilter("all"); setQuery(""); setOnlyFavorites(false); setSortBy("updated_desc");
  }

  if (isAuthLoading) return <div className="p-10 text-center font-mono-custom text-vault-muted">COMPROBANDO SESIÓN...</div>;
  if (!isAuthenticated) { navigate("/login", { replace: true, state: { from: "/vault" } }); return null; }
  if (loading) return <div className="p-10 text-center font-mono-custom text-vault-muted">CARGANDO BIBLIOTECA...</div>;

  return <div className="mx-auto max-w-6xl px-4 py-10">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="font-mono-custom text-xs text-vault-muted">TU COLECCIÓN PERSONAL</p><h1 className="mt-2 font-pixel text-xl text-vault-primary">MI BIBLIOTECA</h1></div><Link to="/games" className="border border-vault-primary px-3 py-2 font-mono-custom text-xs text-vault-primary">+ EXPLORAR JUEGOS</Link></div>
    {error && <p className="mb-3 border border-vault-red p-3 text-sm text-vault-red">{error}</p>}{notice && <p className="mb-3 text-sm text-vault-green">{notice}</p>}
    <div className="mb-4 flex flex-wrap gap-2">{LIBRARY_STATUSES.map(([value, label]) => <button key={value} type="button" onClick={() => setFilter(value)} className={`border px-3 py-2 font-mono-custom text-xs ${filter === value ? "border-vault-primary bg-vault-primary text-vault-bg" : "border-vault-border text-vault-muted"}`}>{label} ({counts[value]})</button>)}</div>
    <div className="mb-6 grid gap-3 border border-vault-border bg-vault-card p-4 md:grid-cols-[minmax(0,1fr)_auto_auto_auto] md:items-end">
      <label><span className="mb-2 block font-mono-custom text-[0.65rem] tracking-[0.08em] text-vault-muted">BUSCAR EN MI BIBLIOTECA</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Título del juego..." className="w-full border border-vault-border bg-vault-bg px-3 py-2 font-mono-custom text-xs text-vault-text placeholder:text-vault-muted/70 focus:border-vault-primary focus:outline-none" /></label>
      <label><span className="mb-2 block font-mono-custom text-[0.65rem] tracking-[0.08em] text-vault-muted">ORDENAR</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="w-full border border-vault-border bg-vault-bg px-3 py-2 font-mono-custom text-xs text-vault-text focus:border-vault-primary focus:outline-none">{LIBRARY_SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button type="button" onClick={() => setOnlyFavorites((value) => !value)} aria-pressed={onlyFavorites} className="border border-vault-border px-3 py-2 font-mono-custom text-xs text-vault-muted hover:border-vault-yellow hover:text-vault-yellow">{onlyFavorites ? "★ SOLO FAVORITOS" : "☆ SOLO FAVORITOS"}</button>
      <button type="button" onClick={clearControls} disabled={!hasActiveControls} className="border border-vault-border px-3 py-2 font-mono-custom text-xs text-vault-muted hover:border-vault-primary hover:text-vault-primary disabled:cursor-not-allowed disabled:opacity-40">LIMPIAR FILTROS</button>
    </div>
    <p className="mb-4 font-mono-custom text-[0.68rem] text-vault-muted">MOSTRANDO {visible.length} DE {entries.length} JUEGOS</p>
    {visible.length === 0 ? <div className="border border-vault-border bg-vault-card p-10 text-center text-vault-muted">{emptyMessage}{entries.length > 0 && hasActiveControls && <button type="button" onClick={clearControls} className="ml-2 underline hover:text-vault-primary">Limpiar filtros</button>}</div> : <div className="space-y-3">{visible.map((entry) => <article key={entry.id} className="flex flex-wrap items-center justify-between gap-4 border border-vault-border bg-vault-card p-4"><div className="flex min-w-0 items-center gap-4"><div className="h-20 w-14 shrink-0 overflow-hidden border border-vault-border bg-vault-bg">{entry.cover_url || covers[entry.external_id] ? <img src={entry.cover_url || covers[entry.external_id]} alt={`Portada de ${entry.title || "juego"}`} className="h-full w-full object-cover" loading="lazy" /> : <span className="flex h-full items-center justify-center font-pixel text-vault-primary">?</span>}</div><div><Link to={`/games/${entry.external_id ?? entry.game_id}`} className="font-semibold text-vault-text hover:text-vault-primary">{entry.title || "Juego sin título"}</Link><p className="mt-1 font-mono-custom text-xs text-vault-muted">{entry.year || "Año N/D"} · actualizado {new Date(entry.updated_at).toLocaleDateString()}</p><div className="mt-2 flex flex-wrap gap-2"><select value={entry.status === "reviewed" ? "pending" : entry.status} disabled={saving === entry.id || entry.status === "reviewed"} onChange={(event) => changeEntry(entry, { status: event.target.value })} className="border border-vault-border bg-vault-bg px-2 py-1 text-xs text-vault-muted"><option value="playing">JUGANDO</option><option value="completed">COMPLETADO</option><option value="on_hold">EN PAUSA</option><option value="dropped">ABANDONADO</option><option value="plan_to_play">POR JUGAR</option><option value="pending">PENDIENTE</option></select><button type="button" disabled={saving === entry.id || entry.status === "reviewed"} onClick={() => changeEntry(entry, { favorite: !entry.favorite })} className={`border px-2 py-1 text-xs ${entry.favorite ? "border-vault-yellow text-vault-yellow" : "border-vault-border text-vault-muted"}`}>{entry.favorite ? "★ FAVORITO" : "☆ FAVORITO"}</button>{(entry.reviewed || entry.status === "reviewed") && <span className="border border-vault-green px-2 py-1 text-xs text-vault-green">✓ RESEÑADO</span>}</div></div></div>{entry.status !== "reviewed" && <button type="button" disabled={saving === entry.id} onClick={() => removeEntry(entry)} className="border border-vault-border px-3 py-2 font-mono-custom text-xs text-vault-muted hover:border-vault-red hover:text-vault-red">{saving === entry.id ? "GUARDANDO" : "ELIMINAR"}</button>}</article>)}</div>}
  </div>;
}
