import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { requestPasswordReset, resetPassword } from "../../services/auth";

export default function PasswordRecovery() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  let submitLabel = token ? "CAMBIAR CONTRASEÑA" : "ENVIAR ENLACE";
  if (loading) submitLabel = "PROCESANDO...";

  async function submit(event) {
    event.preventDefault(); setLoading(true); setError(""); setMessage("");
    try {
      let result;
      if (token) result = await resetPassword({ token, password });
      else result = await requestPasswordReset(email);
      setMessage(result?.message || "Operación completada.");
    } catch (err) { setError(err?.message || "No se pudo completar la solicitud."); }
    finally { setLoading(false); }
  }

  return <div className="px-4 py-10 sm:py-14"><div className="mx-auto w-full max-w-[460px] border border-vault-primary bg-vault-card p-6 shadow-[0_0_30px_rgba(224,64,251,0.16)]">
    <h1 className="font-pixel text-xl text-vault-primary glow-primary">RECUPERAR CONTRASEÑA</h1>
    <p className="mt-4 text-sm leading-relaxed text-vault-muted">{token ? "Crea una contraseña nueva para tu cuenta." : "Escribe el correo asociado y te enviaremos un enlace temporal."}</p>
    <form onSubmit={submit} className="mt-6 space-y-4">
      {!token && <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu correo electrónico" className="w-full border border-vault-border bg-vault-card2 p-3 text-vault-text" />}
      {token && <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="nueva contraseña" className="w-full border border-vault-border bg-vault-card2 p-3 text-vault-text" />}
      <button type="submit" disabled={loading} className="w-full bg-vault-primary p-3 font-mono-custom text-vault-bg disabled:opacity-60">{submitLabel}</button>
    </form>
    {message && <p className="mt-4 text-vault-green">{message}</p>}{error && <p className="mt-4 text-vault-red">{error}</p>}
    <Link to="/login" className="mt-6 block text-center text-vault-cyan">Volver al login</Link>
  </div></div>;
}
