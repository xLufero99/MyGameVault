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

    async function loadProfile() {
      let profile;
      try {
        profile = await getProfile(userId, { signal: controller.signal });
      } catch (error) {
        if (!active || controller.signal.aborted || error?.isAborted) return;
        if (error?.status === 401) {
          const handled = handleUnauthorized(snapshot);
          if (handled && hadStoredToken) {
            setRetryKey((current) => current + 1);
            return;
          }
          setProfileState({
            key,
            status: "error",
            profile: null,
            error: feedbackError(error, "No se pudo verificar tu sesión. Inténtalo de nuevo."),
          });
          return;
        }
        setProfileState({
          key,
          status: "error",
          profile: null,
          error: feedbackError(error, "No se pudo cargar el perfil. Inténtalo de nuevo."),
        });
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
        if (!active || controller.signal.aborted || error?.isAborted) return;
        if (error?.status === 401) {
          const handled = handleUnauthorized(snapshot);
          if (handled && hadStoredToken) {
            setRetryKey((current) => current + 1);
            return;
          }
          setStatsState({
            key,
            status: "error",
            data: null,
            error: feedbackError(error, "No se pudieron cargar las estadísticas."),
          });
          return;
        }
        if (error?.status === 403) {
          setProfileState({ key, status: "success", profile: { ...profile, profile_visibility: "private", bio: null }, error: null });
          setStatsState({ key, status: "skipped", data: null, error: null });
          return;
        }
        setStatsState({
          key,
          status: "error",
          data: null,
          error: feedbackError(error, "No se pudieron cargar las estadísticas."),
        });
      }
    }

    loadProfile();
    return () => {
      active = false;
      controller.abort();
    };
  }, [validUserId, isAuthLoading, userId, requestKey, viewerId, getSessionSnapshot, handleUnauthorized]);

  const handleRetry = useCallback(() => {
    setRetryKey((current) => current + 1);
  }, []);

  if (!validUserId) {
    return (
      <StatePanel
        title="IDENTIFICADOR NO VÁLIDO"
        message="El identificador del perfil no tiene el formato esperado. Revisa la dirección o vuelve al catálogo."
        showExplore
      />
    );
  }

  if (isAuthLoading) {
    return (
      <StatePanel
        title="CARGANDO PERFIL..."
        message="Comprobando tu sesión antes de cargar el perfil."
      />
    );
  }

  const currentProfile = profileState.key === requestKey
    ? profileState
    : { key: requestKey, status: "loading", profile: null, error: null };

  if (currentProfile.status === "loading") {
    return (
      <StatePanel
        title="CARGANDO PERFIL..."
        message="Consultando la información del perfil en el servidor."
      />
    );
  }

  if (currentProfile.status === "error") {
    const errorStatus = currentProfile.error?.status;
    const isNotFound = errorStatus === 404;
    const isForbidden = errorStatus === 403;
    const title = isNotFound
      ? "USUARIO NO ENCONTRADO"
      : isForbidden
        ? "PERFIL NO DISPONIBLE"
        : "NO SE PUDO CARGAR EL PERFIL";

    return (
      <StatePanel
        title={title}
        message={currentProfile.error?.message || "No se pudo cargar el perfil. Inténtalo de nuevo."}
        onRetry={handleRetry}
        showExplore={isNotFound || isForbidden}
      />
    );
  }

  const profile = currentProfile.profile;
  if (!profile) {
    return (
      <StatePanel
        title="NO SE PUDO CARGAR EL PERFIL"
        message="La respuesta del servidor no contiene un perfil válido."
        onRetry={handleRetry}
        showExplore
      />
    );
  }

  const isOwner = Boolean(viewerId && viewerId === profile.id);
  const isPrivateVisitor = !isOwner && profile.profile_visibility === "private";

  let statsStatus = "idle";
  let statsData = null;
  let statsError = "";

  if (!isPrivateVisitor) {
    if (statsState.key !== requestKey) {
      statsStatus = "loading";
    } else if (statsState.status === "success") {
      statsStatus = "success";
      statsData = statsState.data;
    } else if (statsState.status === "error") {
      statsStatus = "error";
      statsError = statsState.error?.message || "No se pudieron cargar las estadísticas.";
    } else {
      statsStatus = "loading";
    }
  }

  return (
    <ProfileView
      profile={profile}
      isOwner={isOwner}
      statsStatus={statsStatus}
      stats={statsData}
      statsError={statsError}
      onRetryStats={isPrivateVisitor ? undefined : handleRetry}
      onEdit={isOwner ? () => navigate("/profile") : undefined}
    />
  );
}
