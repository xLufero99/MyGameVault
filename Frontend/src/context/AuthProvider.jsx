import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clearStoredAccessToken,
  computeAccessTokenExpiresAtMs,
  getCurrentUser,
  getStoredAuthSession,
  isSessionExpired,
  loginUser as loginUserRequest,
  registerUser as registerUserRequest,
  storeAuthSession,
} from "../services/auth";
import { AuthContext } from "./authContext";

const EXPIRED_SESSION_MESSAGE = "Tu sesi?n ha expirado. Inicia sesi?n de nuevo para continuar.";

function authErrorWithCode(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function AuthProvider({ children }) {
  const [initialSession] = useState(() => {
    const session = getStoredAuthSession();
    const expiresAtMs = session.expiresAtMs ?? computeAccessTokenExpiresAtMs({ token: session.token });
    return { ...session, expiresAtMs, expired: Boolean(session.token) && isSessionExpired(expiresAtMs) };
  });
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(initialSession.token) && !initialSession.expired);
  const [authError, setAuthError] = useState("");
  const [sessionNotice, setSessionNotice] = useState(() => (initialSession.expired ? EXPIRED_SESSION_MESSAGE : ""));
  const [isVoluntaryLogout, setIsVoluntaryLogout] = useState(false);
  const sessionRef = useRef(0);
  const isRestoringRef = useRef(Boolean(initialSession.token) && !initialSession.expired);
  const expiryTimerRef = useRef(null);
  const expiryHandledRef = useRef(initialSession.expired);
  const userRef = useRef(null);

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const applyUser = useCallback((nextUser) => {
    userRef.current = nextUser;
    setUser(nextUser);
  }, []);

  const clearSessionState = useCallback((nextUser = null) => {
    applyUser(nextUser);
    setIsAuthLoading(false);
    isRestoringRef.current = false;
  }, [applyUser]);

  const handleExpiredSession = useCallback((message = EXPIRED_SESSION_MESSAGE) => {
    if (expiryHandledRef.current) return;
    expiryHandledRef.current = true;
    clearExpiryTimer();
    sessionRef.current += 1;
    try {
      clearStoredAccessToken();
    } catch {
      setAuthError("Tu sesi?n expir?, pero no se pudo eliminar del navegador. Recarga la p?gina o borra los datos del sitio.");
    }
    setSessionNotice(message);
    clearSessionState(null);
  }, [clearExpiryTimer, clearSessionState]);

  const getSessionSnapshot = useCallback(() => {
    const currentUser = userRef.current;
    const stored = getStoredAuthSession();
    if (!currentUser || !stored.token) return null;
    const expiresAtMs = stored.expiresAtMs ?? computeAccessTokenExpiresAtMs({ token: stored.token });
    if (isSessionExpired(expiresAtMs)) return null;
    return {
      sessionId: sessionRef.current,
      userId: currentUser.id,
      token: stored.token,
    };
  }, []);

  const updateUser = useCallback((updatedUser, snapshot) => {
    if (!snapshot || !updatedUser || typeof updatedUser !== "object") return false;
    if (typeof updatedUser.id !== "string" || updatedUser.id !== snapshot.userId) return false;
    if (sessionRef.current !== snapshot.sessionId || expiryHandledRef.current) return false;
    const currentUser = userRef.current;
    if (!currentUser || currentUser.id !== snapshot.userId) return false;
    const stored = getStoredAuthSession();
    if (!stored.token || stored.token !== snapshot.token) return false;
    const expiresAtMs = stored.expiresAtMs ?? computeAccessTokenExpiresAtMs({ token: stored.token });
    if (isSessionExpired(expiresAtMs)) return false;
    applyUser(updatedUser);
    return true;
  }, [applyUser]);

  const handleUnauthorized = useCallback((snapshot = null) => {
    if (snapshot) {
      if (sessionRef.current !== snapshot.sessionId) return false;
      const stored = getStoredAuthSession();
      if (!stored.token || stored.token !== snapshot.token) return false;
    }
    handleExpiredSession();
    return true;
  }, [handleExpiredSession]);

  const scheduleExpiry = useCallback((expiresAtMs, activeSessionId) => {
    clearExpiryTimer();
    if (typeof expiresAtMs !== "number" || !Number.isFinite(expiresAtMs)) return;

    const schedule = (targetMs) => {
      const delay = targetMs - Date.now();
      if (delay <= 0) {
        if (sessionRef.current === activeSessionId) handleExpiredSession();
        return;
      }
      expiryTimerRef.current = window.setTimeout(() => {
        expiryTimerRef.current = null;
        if (sessionRef.current !== activeSessionId) return;
        const current = getStoredAuthSession();
        const currentExpiresAtMs = current.expiresAtMs ?? computeAccessTokenExpiresAtMs({ token: current.token });
        if (!current.token || isSessionExpired(currentExpiresAtMs)) {
          handleExpiredSession();
          return;
        }
        schedule(currentExpiresAtMs);
      }, Math.min(delay, 2147483647));
    };

    schedule(expiresAtMs);
  }, [clearExpiryTimer, handleExpiredSession]);

  useEffect(() => {
    const token = initialSession.token;
    const expiresAtMs = initialSession.expiresAtMs;

    if (!token) {
      isRestoringRef.current = false;
      return undefined;
    }

    if (initialSession.expired) {
      isRestoringRef.current = false;
      window.setTimeout(() => {
        try {
          clearStoredAccessToken();
        } catch {
          setAuthError("Tu sesi?n expir?, pero no se pudo eliminar del navegador. Recarga la p?gina o borra los datos del sitio.");
        }
      }, 0);
      return undefined;
    }

    const sessionId = ++sessionRef.current;
    let active = true;
    isRestoringRef.current = true;
    expiryHandledRef.current = false;
    scheduleExpiry(expiresAtMs, sessionId);

    getCurrentUser(token)
      .then((profile) => {
        if (!active || sessionRef.current !== sessionId || expiryHandledRef.current) return;
        const current = getStoredAuthSession();
        const currentExpiresAtMs = current.expiresAtMs ?? computeAccessTokenExpiresAtMs({ token: current.token });
        if (!current.token || current.token !== token || isSessionExpired(currentExpiresAtMs)) {
          handleExpiredSession();
          return;
        }
        applyUser(profile);
      })
      .catch((error) => {
        if (!active || sessionRef.current !== sessionId || expiryHandledRef.current) return;

        if (error?.status === 401) {
          clearExpiryTimer();
          expiryHandledRef.current = true;
          sessionRef.current += 1;
          try {
            clearStoredAccessToken();
          } catch {
            setAuthError(
              "Tu sesi?n no es v?lida, pero no se pudo eliminar del navegador. Recarga la p?gina o inicia sesi?n de nuevo.",
            );
          }
          setSessionNotice(EXPIRED_SESSION_MESSAGE);
          clearSessionState(null);
          return;
        }

        applyUser(null);
        setAuthError(error?.message || "No se pudo comprobar tu sesi?n. Int?ntalo de nuevo.");
      })
      .finally(() => {
        if (!active || sessionRef.current !== sessionId) return;
        isRestoringRef.current = false;
        setIsAuthLoading(false);
      });

    return () => {
      active = false;
      clearExpiryTimer();
    };
  }, [applyUser, clearExpiryTimer, clearSessionState, handleExpiredSession, initialSession, scheduleExpiry]);

  useEffect(() => {
    function recheckExpiry() {
      const current = getStoredAuthSession();
      if (!current.token) return;
      const currentExpiresAtMs = current.expiresAtMs ?? computeAccessTokenExpiresAtMs({ token: current.token });
      if (isSessionExpired(currentExpiresAtMs)) {
        handleExpiredSession();
      }
    }

    window.addEventListener("focus", recheckExpiry);
    document.addEventListener("visibilitychange", recheckExpiry);
    return () => {
      window.removeEventListener("focus", recheckExpiry);
      document.removeEventListener("visibilitychange", recheckExpiry);
    };
  }, [handleExpiredSession]);

  const establishSession = useCallback((data) => {
    const sessionId = ++sessionRef.current;
    expiryHandledRef.current = false;
    setAuthError("");
    setSessionNotice("");
    setIsVoluntaryLogout(false);
    const expiresAtMs = computeAccessTokenExpiresAtMs({
      token: data.access_token,
      expiresInSeconds: data.expires_in,
    });
    if (isSessionExpired(expiresAtMs)) {
      expiryHandledRef.current = true;
      try {
        clearStoredAccessToken();
      } catch {
        // ignore storage cleanup failure
      }
      clearSessionState(null);
      setSessionNotice(EXPIRED_SESSION_MESSAGE);
      throw authErrorWithCode("La sesi?n recibida ya expir?. Inicia sesi?n de nuevo.", "EXPIRED_SESSION");
    }
    try {
      storeAuthSession({ accessToken: data.access_token, expiresInSeconds: data.expires_in });
    } catch {
      throw authErrorWithCode("No se pudo guardar la sesi?n en este navegador.", "STORAGE_ERROR");
    }

    scheduleExpiry(expiresAtMs, sessionId);
    applyUser(data.user);
    setIsAuthLoading(false);
    isRestoringRef.current = false;
    return data.user;
  }, [applyUser, clearSessionState, scheduleExpiry]);

  const login = useCallback(async ({ identifier, password }) => {
    if (isRestoringRef.current) {
      throw authErrorWithCode(
        "Estamos comprobando tu sesión. Espera un momento e inténtalo de nuevo.",
        "AUTH_LOADING",
      );
    }

    const sessionId = sessionRef.current;
    setAuthError("");
    setSessionNotice("");

    let data;
    try {
      data = await loginUserRequest({ identifier, password });
    } catch (error) {
      if (sessionRef.current !== sessionId) {
        throw authErrorWithCode(
          "La sesión cambió durante el inicio de sesión. Inténtalo de nuevo.",
          "STALE_SESSION",
        );
      }
      throw error;
    }

    if (sessionRef.current !== sessionId) {
      throw authErrorWithCode(
        "La sesión cambió durante el inicio de sesión. Inténtalo de nuevo.",
        "STALE_SESSION",
      );
    }

    return establishSession(data);
  }, [establishSession]);

  const register = useCallback(async ({ email, username, password }) => {
    return registerUserRequest({ email, username, password });
  }, []);

  const logout = useCallback(() => {
    try {
      clearStoredAccessToken();
    } catch {
      const message = "No se pudo cerrar sesión porque el navegador no permitió borrar los datos. Inténtalo de nuevo.";
      setAuthError(message);
      throw authErrorWithCode(message, "STORAGE_ERROR");
    }

    clearExpiryTimer();
    expiryHandledRef.current = false;
    sessionRef.current += 1;
    isRestoringRef.current = false;
    setIsVoluntaryLogout(true);
    setSessionNotice("");
    setAuthError("");
    applyUser(null);
    setIsAuthLoading(false);
  }, [applyUser, clearExpiryTimer]);

  const dismissAuthError = useCallback(() => setAuthError(""), []);
  const dismissSessionNotice = useCallback(() => setSessionNotice(""), []);
  const consumeVoluntaryLogout = useCallback(() => setIsVoluntaryLogout(false), []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAuthLoading,
      authError,
      sessionNotice,
      isVoluntaryLogout,
      login,
      register,
      establishSession,
      logout,
      getSessionSnapshot,
      updateUser,
      handleUnauthorized,
      dismissAuthError,
      dismissSessionNotice,
      consumeVoluntaryLogout,
    }),
    [user, isAuthLoading, authError, sessionNotice, isVoluntaryLogout, login, register, establishSession, logout, getSessionSnapshot, updateUser, handleUnauthorized, dismissAuthError, dismissSessionNotice, consumeVoluntaryLogout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
