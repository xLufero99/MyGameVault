import { useState } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { importRawgGame } from "../../services/api";

export default function Admin() {
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const [externalId, setExternalId] = useState("3498");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthLoading) return <div className="p-10 text-center font-mono-custom text-vault-muted">COMPROBANDO SESIÓN...</div>;
  if (!isAuthenticated || user?.role !== "admin") return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true); setMessage(""); setError("");
    try {
      const game = await importRawgGame(externalId);
      setMessage(`IMPORTADO: ${game.title}`);
    } catch (reason) { setError(reason.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="border border-vault-primary bg-vault-card p-6">
        <p className="mb-2 font-mono-custom text-xs text-vault-cyan">&gt; ADMIN / CATÁLOGO</p>
        <h1 className="mb-4 font-pixel text-xl text-vault-primary">IMPORTAR JUEGO</h1>
        <p className="mb-6 text-sm text-vault-muted">Introduce el ID numérico de RAWG para crear el juego interno.</p>
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input type="number" min="1" value={externalId} onChange={(event) => setExternalId(event.target.value)} className="min-w-0 flex-1 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-vault-text" aria-label="ID de RAWG" />
          <button type="submit" disabled={loading} className="border border-vault-primary bg-vault-primary px-4 py-3 font-mono-custom text-sm text-vault-bg disabled:opacity-60">{loading ? "IMPORTANDO..." : "IMPORTAR"}</button>
        </form>
        {message && <p className="mt-5 font-mono-custom text-sm text-vault-green">{message}</p>}
        {error && <p className="mt-5 font-mono-custom text-sm text-vault-red">{error}</p>}
      </div>
    </div>
  );
}
