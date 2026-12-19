import { useEffect, useState } from "react";
import { Link } from "react-router";
import Avatar from "../../components/profile/Avatar";
import { searchUsers } from "../../services/community";

export default function Community() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const value = query.trim();
    if (!value) { setUsers([]); setLoading(false); return undefined; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true); setError("");
      try { setUsers(await searchUsers(value, { signal: controller.signal })); }
      catch (e) { if (e.name !== "AbortError") setError(e.message); }
      finally { setLoading(false); }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  return <main className="mx-auto max-w-5xl px-4 py-10"><p className="font-mono-custom text-xs text-vault-muted">&gt; COMUNIDAD</p><h1 className="mt-2 font-pixel text-xl text-vault-primary">BUSCAR USUARIOS</h1><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por username..." className="mt-6 w-full border border-vault-border bg-vault-card p-4 font-mono-custom text-sm text-vault-text outline-none focus:border-vault-primary" />{loading && <p className="mt-4 text-sm text-vault-muted">BUSCANDO...</p>}{error && <p className="mt-4 text-sm text-vault-red">{error}</p>}{query && !loading && !error && users.length === 0 && <p className="mt-4 text-sm text-vault-muted">No se encontraron usuarios.</p>}<div className="mt-4 space-y-2">{users.map((user) => <Link key={user.id} to={`/users/${user.id}`} className="flex items-center gap-3 border border-vault-border bg-vault-card p-3 hover:border-vault-primary"><Avatar src={user.avatar_url} username={user.username} size="sm" /><span className="text-vault-text">@{user.username}</span></Link>)}</div><section className="mt-12 border border-vault-border bg-vault-card p-8 text-center"><p className="font-pixel text-vault-primary">EN CONSTRUCCIÓN</p><p className="mt-3 text-sm text-vault-muted">Próximamente habrá más funciones de comunidad.</p></section></main>;
}
