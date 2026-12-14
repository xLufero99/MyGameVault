import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { getLocationFrom } from "../../utils/authNavigation";

export default function ProtectedRoute() {
  const { isAuthenticated, isAuthLoading, isVoluntaryLogout, sessionNotice } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return (
      <div className="px-4 py-16" aria-live="polite">
        <div className="mx-auto max-w-2xl border border-vault-border bg-vault-card p-8 text-center">
          <p className="font-pixel text-vault-primary" style={{ fontSize: "0.65rem", letterSpacing: "0.08em" }}>
            COMPROBANDO SESIÓN...
          </p>
          <p className="mt-4 font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
            Espera un momento mientras validamos tu acceso.
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (isVoluntaryLogout) {
      return <Navigate to="/games" replace />;
    }
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: getLocationFrom(location), reason: sessionNotice ? "expired" : "protected" }}
      />
    );
  }

  return <Outlet />;
}
