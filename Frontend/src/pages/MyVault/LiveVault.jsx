import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { deleteFromLibrary, getLibrary } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";

const LABELS = { playing: "JUGANDO", completed: "COMPLETADO", paused: "PAUSADO", dropped: "ABANDONADO", plan_to_play: "PENDIENTE" };

export default function LiveVault() {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isAuthenticated) return;
    getLibrary().then(setEntries).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [isAuthenticated]);
  if (isAuthLoading) return <div className="p-10 text-center font-mono-custom text-vault-muted">COMPROBANDO SESIÓN...</div>;
  if (!isAuthenticated) { navigate("/login", { replace: true, state: { from: "/vault" } }); return null; }
  if (loading) return <div className="p-10 text-center font-mono-custom text-vault-muted">CARGANDO BIBLIOTECA...</div>;
  return <div className="mx-auto max-w-5xl px-4 py-10"><h1 className="mb-6 font-pixel text-xl text-vault-primary">MI BIBLIOTECA</h1>{error && <p className="mb-4 text-vault-red">{error}</p>}{entries.length === 0 ? <div className="border border-vault-border bg-vault-card p-8 text-center text-vault-muted">Aún no tienes juegos en tu biblioteca.</div> : <div className="space-y-3">{entries.map((entry) => <article key={entry.id} className="flex items-center justify-between gap-4 border border-vault-border bg-vault-card p-4"><div><p className="font-mono-custom text-xs text-vault-muted">JUEGO INTERNO</p><p className="font-mono-custom text-sm text-vault-text">{entry.game_id}</p><span className="text-xs text-vault-primary">{LABELS[entry.status] ?? entry.status}{entry.favorite ? " · FAVORITO" : ""}</span></div><button type="button" onClick={() => deleteFromLibrary(entry.id).then(() => setEntries((current) => current.filter((item) => item.id !== entry.id))).catch((e) => setError(e.message))} className="border border-vault-border px-3 py-2 font-mono-custom text-xs text-vault-muted hover:border-vault-red hover:text-vault-red">ELIMINAR</button></article>)}</div>}<Link to="/games" className="mt-6 inline-block font-mono-custom text-xs text-vault-cyan">&lt; EXPLORAR JUEGOS</Link></div>;
}
