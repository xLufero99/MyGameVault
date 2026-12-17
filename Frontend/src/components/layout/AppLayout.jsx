import { Outlet, useNavigate } from "react-router";
import { useEffect } from "react";
import Footer from "./Footer";
import Navbar from "./Navbar";
import { useAuth } from "../../hooks/useAuth";

function AppLayout() {
  const { user, isAuthenticated, isAuthLoading, authError, sessionNotice, isVoluntaryLogout, logout, dismissAuthError, dismissSessionNotice, consumeVoluntaryLogout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isVoluntaryLogout) return;
    navigate("/games", { replace: true });
    consumeVoluntaryLogout();
  }, [consumeVoluntaryLogout, isVoluntaryLogout, navigate]);



  function handleLogout() {
    try {
      logout();
    } catch {
      return;
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-vault-bg">
      <Navbar
        isLoggedIn={isAuthenticated}
        isAuthLoading={isAuthLoading}
        user={user}
        onLogout={handleLogout}
      />
      <main className="flex-1 pt-16">
        {authError && (
          <div role="alert" className="border-b border-vault-red/50 bg-vault-red/10 px-4 py-3">
            <div className="mx-auto flex max-w-7xl items-start justify-between gap-3">
              <p className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.82rem]">
                {authError}
              </p>
              <button
                type="button"
                onClick={dismissAuthError}
                className="shrink-0 border border-vault-red/60 px-2 py-1 font-mono-custom text-[0.65rem] tracking-[0.06em] text-vault-red transition-colors hover:bg-vault-red/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-red"
              >
                DESCARTAR
              </button>
            </div>
          </div>
        )}
        {!isAuthenticated && sessionNotice && (
          <div role="status" aria-live="polite" className="border-b border-vault-yellow/50 bg-vault-yellow/10 px-4 py-3">
            <div className="mx-auto flex max-w-7xl items-start justify-between gap-3">
              <p className="font-mono-custom text-xs leading-relaxed text-vault-yellow sm:text-[0.82rem]">
                {sessionNotice}
              </p>
              <button
                type="button"
                onClick={dismissSessionNotice}
                className="shrink-0 border border-vault-yellow/60 px-2 py-1 font-mono-custom text-[0.65rem] tracking-[0.06em] text-vault-yellow transition-colors hover:bg-vault-yellow/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-yellow"
              >
                DESCARTAR
              </button>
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
