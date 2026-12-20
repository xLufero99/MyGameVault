import { Outlet, useLocation, useNavigate } from "react-router";
import { useEffect } from "react";
import Footer from "./Footer";
import Navbar from "./Navbar";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";

const PAGE_METADATA = {
  "/": ["MyGameVault | Catálogo de videojuegos", "Explora fichas de videojuegos y encuentra tu próxima partida en MyGameVault."],
  "/home": ["Inicio | MyGameVault", "Descubre lanzamientos recientes y videojuegos destacados en MyGameVault."],
  "/games": ["Explorar juegos | MyGameVault", "Busca y filtra videojuegos por género, plataforma, año y puntuación."],
  "/login": ["Iniciar sesión | MyGameVault", "Inicia sesión en MyGameVault para organizar tu biblioteca y reseñas."],
  "/register": ["Crear cuenta | MyGameVault", "Crea tu cuenta gratuita de MyGameVault y empieza a organizar tus juegos."],
  "/vault": ["Mi biblioteca | MyGameVault", "Gestiona tus juegos, estados, favoritos y reseñas en tu biblioteca personal."],
  "/profile": ["Perfil | MyGameVault", "Consulta el perfil, la biblioteca y las reseñas públicas de la comunidad MyGameVault."],
  "/community": ["Comunidad | MyGameVault", "Encuentra usuarios y descubre la comunidad de MyGameVault."],
};

function AppLayout() {
  const { user, isAuthenticated, isAuthLoading, authError, sessionNotice, isVoluntaryLogout, logout, dismissAuthError, dismissSessionNotice, consumeVoluntaryLogout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isVoluntaryLogout) return;
    navigate("/games", { replace: true });
    consumeVoluntaryLogout();
  }, [consumeVoluntaryLogout, isVoluntaryLogout, navigate]);

  useEffect(() => {
    const metadata = PAGE_METADATA[location.pathname];
    if (!metadata) return;
    document.title = metadata[0];
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", metadata[1]);
  }, [location.pathname]);

  async function handleLogout() {
    try {
      logout();
      toast.success("Sesión cerrada.", { dedupeKey: "auth-logout" });
    } catch {
      toast.error("No se pudo cerrar la sesión. Inténtalo de nuevo.", { dedupeKey: "auth-logout-error" });
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-vault-bg">
      <Navbar isLoggedIn={isAuthenticated} isAuthLoading={isAuthLoading} user={user} onLogout={handleLogout} />
      <main className="min-h-svh flex-1 pt-16">
        {authError && (
          <div role="alert" className="border-b border-vault-red/50 bg-vault-red/10 px-4 py-3">
            <div className="mx-auto flex max-w-7xl items-start justify-between gap-3">
              <p className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.82rem]">{authError}</p>
              <button type="button" onClick={dismissAuthError} className="shrink-0 border border-vault-red/60 px-2 py-1 font-mono-custom text-[0.65rem] tracking-[0.06em] text-vault-red transition-colors hover:bg-vault-red/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-red">DESCARTAR</button>
            </div>
          </div>
        )}
        {!isAuthenticated && sessionNotice && (
          <div role="status" aria-live="polite" className="border-b border-vault-yellow/50 bg-vault-yellow/10 px-4 py-3">
            <div className="mx-auto flex max-w-7xl items-start justify-between gap-3">
              <p className="font-mono-custom text-xs leading-relaxed text-vault-yellow sm:text-[0.82rem]">{sessionNotice}</p>
              <button type="button" onClick={dismissSessionNotice} className="shrink-0 border border-vault-yellow/60 px-2 py-1 font-mono-custom text-[0.65rem] tracking-[0.06em] text-vault-yellow transition-colors hover:bg-vault-yellow/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-yellow">DESCARTAR</button>
            </div>
          </div>
        )}
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default AppLayout;
