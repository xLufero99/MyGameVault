import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import ProfileEditForm from "../../components/profile/ProfileEditForm";
import ProfileView from "../../components/profile/ProfileView";
import { getUserStats, updateMyProfile } from "../../services/profile";

const INITIAL_STATS_STATE = {
  userId: null,
  status: "loading",
  data: null,
  error: "",
};

function Profile() {
  const {
    user,
    getSessionSnapshot,
    updateUser,
    handleUnauthorized,
  } = useAuth();
  const [statsState, setStatsState] = useState(INITIAL_STATS_STATE);
  const [reloadKey, setReloadKey] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");

  const userId = typeof user?.id === "string" ? user.id : "";

  useEffect(() => {
    if (!userId) return undefined;

    const controller = new AbortController();
    const snapshot = getSessionSnapshot();

    getUserStats(userId, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setStatsState({ userId, status: "success", data, error: "" });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.isAborted) return;
        if (error?.status === 401) {
          handleUnauthorized(snapshot);
          return;
        }
        setStatsState({
          userId,
          status: "error",
          data: null,
          error: error?.message || "No se pudieron cargar las estadísticas.",
        });
      });

    return () => controller.abort();
  }, [userId, reloadKey, getSessionSnapshot, handleUnauthorized]);

  const currentStats = statsState.userId === userId
    ? statsState
    : { userId, status: "loading", data: null, error: "" };

  const handleRetryStats = useCallback(() => {
    if (!userId) return;
    setStatsState({ userId, status: "loading", data: null, error: "" });
    setReloadKey((current) => current + 1);
  }, [userId]);

  const handleEdit = useCallback(() => {
    setProfileNotice("");
    setIsEditing(true);
  }, []);

  const handleCancel = useCallback(() => {
    setIsEditing(false);
  }, []);

  const handleSaveProfile = useCallback(async (payload, { signal } = {}) => {
    const snapshot = getSessionSnapshot();
    if (!snapshot) {
      handleUnauthorized(null);
      throw new Error("Tu sesión ya no está activa. Inicia sesión de nuevo para guardar los cambios.");
    }

    try {
      const updated = await updateMyProfile(payload, { signal });
      const applied = updateUser(updated, snapshot);
      if (!applied) {
        const error = new Error("La sesión cambió mientras se guardaba el perfil. Vuelve a intentarlo.");
        error.code = "STALE_SESSION";
        throw error;
      }
      setProfileNotice("Perfil actualizado correctamente.");
      return updated;
    } catch (error) {
      if (!signal?.aborted && error?.status === 401) {
        handleUnauthorized(snapshot);
      }
      throw error;
    }
  }, [getSessionSnapshot, handleUnauthorized, updateUser]);

  if (!user) return null;

  if (isEditing) {
    return (
      <ProfileEditForm
        key={user.id}
        user={user}
        onSubmit={handleSaveProfile}
        onCancel={handleCancel}
      />
    );
  }

  return (
    <ProfileView
      profile={user}
      isOwner
      statsStatus={currentStats.status}
      stats={currentStats.data}
      statsError={currentStats.error}
      onRetryStats={handleRetryStats}
      onEdit={handleEdit}
      notice={profileNotice}
    />
  );
}

export default Profile;
