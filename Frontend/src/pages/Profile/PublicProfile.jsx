import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { getStoredAccessToken } from "../../services/auth";
import { getProfile, getUserStats, isValidUserId } from "../../services/profile";
import ProfileView from "../../components/profile/ProfileView";

const INITIAL_PROFILE_STATE = {
  key: null,
  status: "loading",
  profile: null,
  error: null,
};

const INITIAL_STATS_STATE = {
  key: null,
  status: "idle",
  data: null,
  error: null,
};

function feedbackError(error, fallbackMessage) {
  return {
    status: error?.status ?? 0,
    code: error?.code ?? "",
    message: error?.message || fallbackMessage,
  };
}

function isRequestCancelled(error, signal, active) {
  return !active || signal.aborted || error?.isAborted || error?.name === "AbortError";
}

function retryAfterUnauthorized(error, snapshot, hadStoredToken, handleUnauthorized, setRetryKey) {
  if (error?.status !== 401 || !handleUnauthorized(snapshot) || !hadStoredToken) return false;
  setRetryKey((current) => current + 1);
  return true;
}

function shouldSkipProfileFailure(error, signal, active, snapshot, hadStoredToken, handleUnauthorized, setRetryKey) {
  if (isRequestCancelled(error, signal, active)) return true;
  return retryAfterUnauthorized(error, snapshot, hadStoredToken, handleUnauthorized, setRetryKey);
}

function handleProfileRequestFailure(error, context) {
  const { key, signal, isActive, snapshot, hadStoredToken, handleUnauthorized, setRetryKey, setProfileState } = context;
  if (shouldSkipProfileFailure(error, signal, isActive(), snapshot, hadStoredToken, handleUnauthorized, setRetryKey)) return;
  const fallback = error?.status === 401
    ? "No se pudo verificar tu sesión. Inténtalo de nuevo."
    : "No se pudo cargar el perfil. Inténtalo de nuevo.";
  setProfileState({ key, status: "error", profile: null, error: feedbackError(error, fallback) });
}

function handleStatsRequestFailure(error, profile, context) {
  const { key, signal, isActive, snapshot, hadStoredToken, handleUnauthorized, setRetryKey, setProfileState, setStatsState } = context;
  if (shouldSkipProfileFailure(error, signal, isActive(), snapshot, hadStoredToken, handleUnauthorized, setRetryKey)) return;
  if (error?.status === 403) {
    setProfileState({ key, status: "success", profile: { ...profile, profile_visibility: "private", bio: null }, error: null });
    setStatsState({ key, status: "skipped", data: null, error: null });
    return;
  }
  setStatsState({ key, status: "error", data: null, error: feedbackError(error, "No se pudieron cargar las estadísticas.") });
}

function StatePanel({ title, message, onRetry, showExplore = false }) {
  return (
    <div className="animate-fade mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="border border-vault-border bg-vault-card p-6 text-center sm:p-8">
        <p className="font-pixel text-[0.68rem] leading-[1.9] tracking-[0.08em] text-vault-primary sm:text-[0.78rem]">
          {title}
        </p>
        <p className="mt-4 font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
          {message}
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {typeof onRetry === "function" && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center justify-center border border-vault-primary px-4 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-primary transition-all hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            >
              REINTENTAR
            </button>
          )}
          {showExplore && (
            <Link
              to="/games"
              className="inline-flex items-center justify-center border border-vault-border px-4 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            >
              EXPLORAR JUEGOS &gt;
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function renderProfileStatus(validUserId, isAuthLoading, currentProfile, handleRetry) {
  if (!validUserId) return <StatePanel title="IDENTIFICADOR NO VÁLIDO" message="El identificador del perfil no tiene el formato esperado. Revisa la dirección o vuelve al catálogo." showExplore />;
  if (isAuthLoading || currentProfile.status === "loading") return <StatePanel title="CARGANDO PERFIL..." message="Consultando la información del perfil en el servidor." />;
  if (currentProfile.status === "error") {
    const isNotFound = currentProfile.error?.status === 404;
    const isForbidden = currentProfile.error?.status === 403;
    let title = "NO SE PUDO CARGAR EL PERFIL";
    if (isNotFound) title = "USUARIO NO ENCONTRADO";
    else if (isForbidden) title = "PERFIL NO DISPONIBLE";
    return <StatePanel title={title} message={currentProfile.error?.message || "No se pudo cargar el perfil. Inténtalo de nuevo."} onRetry={handleRetry} showExplore={isNotFound || isForbidden} />;
  }
  if (!currentProfile.profile) return <StatePanel title="NO SE PUDO CARGAR EL PERFIL" message="La respuesta del servidor no contiene un perfil válido." onRetry={handleRetry} showExplore />;
  return null;
}

function getStatsView(statsState, requestKey, isPrivateVisitor) {
  if (isPrivateVisitor) return { status: "idle", data: null, error: "" };
  if (statsState.key !== requestKey || statsState.status !== "success") {
    if (statsState.status === "error" && statsState.key === requestKey) {
      return { status: "error", data: null, error: statsState.error?.message || "No se pudieron cargar las estadísticas." };
    }
    return { status: "loading", data: null, error: "" };
  }
  return { status: "success", data: statsState.data, error: "" };
}

export default function PublicProfile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const {
    user,
    isAuthLoading,
    getSessionSnapshot,
    handleUnauthorized,
  } = useAuth();
  const [retryKey, setRetryKey] = useState(0);
  const [profileState, setProfileState] = useState(INITIAL_PROFILE_STATE);
  const [statsState, setStatsState] = useState(INITIAL_STATS_STATE);

  const validUserId = isValidUserId(userId);
  const viewerId = typeof user?.id === "string" ? user.id : "";
  const requestKey = validUserId ? `${userId.trim()}|${viewerId || "guest"}|${retryKey}` : "";

  useEffect(() => {
    if (!validUserId || isAuthLoading) return undefined;

    const controller = new AbortController();
    const key = requestKey;
    const snapshot = getSessionSnapshot();
    const hadStoredToken = Boolean(getStoredAccessToken());
    let active = true;
    const failureContext = { key, signal: controller.signal, isActive: () => active, snapshot, hadStoredToken, handleUnauthorized, setRetryKey, setProfileState, setStatsState };

    async function loadProfile() {
      let profile;
      try {
        profile = await getProfile(userId, { signal: controller.signal });
      } catch (error) {
        handleProfileRequestFailure(error, failureContext);
        return;
      }

      if (!active || controller.signal.aborted) return;
      setProfileState({ key, status: "success", profile, error: null });

      const isOwnerNow = Boolean(viewerId && viewerId === profile.id);
      if (profile.profile_visibility === "private" && !isOwnerNow) {
        setStatsState({ key, status: "skipped", data: null, error: null });
        return;
      }

      try {
        const stats = await getUserStats(userId, { signal: controller.signal });
        if (!active || controller.signal.aborted) return;
        setStatsState({ key, status: "success", data: stats, error: null });
      } catch (error) {
        handleStatsRequestFailure(error, profile, failureContext);
      }
    }

    void loadProfile();
    return () => {
      active = false;
      controller.abort();
    };
  }, [validUserId, isAuthLoading, userId, requestKey, viewerId, getSessionSnapshot, handleUnauthorized]);

  const handleRetry = useCallback(() => {
    setRetryKey((current) => current + 1);
  }, []);

  const currentProfile = profileState.key === requestKey
    ? profileState
    : { key: requestKey, status: "loading", profile: null, error: null };
  const statusPanel = renderProfileStatus(validUserId, isAuthLoading, currentProfile, handleRetry);
  if (statusPanel) return statusPanel;

  const profile = currentProfile.profile;

  const isOwner = Boolean(viewerId && viewerId === profile.id);
  const isPrivateVisitor = !isOwner && profile.profile_visibility === "private";

  const statsView = getStatsView(statsState, requestKey, isPrivateVisitor);

  return (
    <ProfileView
      profile={profile}
      isOwner={isOwner}
      statsStatus={statsView.status}
      stats={statsView.data}
      statsError={statsView.error}
      onRetryStats={isPrivateVisitor ? undefined : handleRetry}
      onEdit={isOwner ? () => navigate("/profile") : undefined}
    />
  );
}
