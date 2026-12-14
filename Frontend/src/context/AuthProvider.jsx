import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clearStoredAccessToken,
  getCurrentUser,
  getStoredAccessToken,
  loginUser as loginUserRequest,
  storeAccessToken,
} from "../services/auth";
import { AuthContext } from "./authContext";

function authErrorWithCode(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function AuthProvider({ children }) {
  const [initialToken] = useState(() => getStoredAccessToken());
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(initialToken));
  const [authError, setAuthError] = useState("");
  const sessionRef = useRef(0);
  const isRestoringRef = useRef(isAuthLoading);

  useEffect(() => {
    const token = initialToken;
    if (!token) {
      isRestoringRef.current = false;
      return undefined;
    }

    const sessionId = ++sessionRef.current;
    let active = true;
    isRestoringRef.current = true;

    getCurrentUser(token)
      .then((profile) => {
        if (!active || sessionRef.current !== sessionId) return;
        setUser(profile);
      })
      .catch((error) => {
        if (!active || sessionRef.current !== sessionId) return;

        if (error?.status === 401) {
          try {
            clearStoredAccessToken();
          } catch {
            setAuthError(
              "Tu sesión no es válida, pero no se pudo eliminar del navegador. Recarga la página o inicia sesión de nuevo.",
            );
          }
          setUser(null);
          return;
        }

        setUser(null);
        setAuthError(error?.message || "No se pudo comprobar tu sesión. Inténtalo de nuevo.");
      })
      .finally(() => {
        if (!active || sessionRef.current !== sessionId) return;
        isRestoringRef.current = false;
        setIsAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialToken]);

  const establishSession = useCallback((data) => {
    try {
      storeAccessToken(data.access_token);
    } catch {
      throw authErrorWithCode("No se pudo guardar la sesión en este navegador.", "STORAGE_ERROR");
    }
    setUser(data.user);
    setIsAuthLoading(false);
    isRestoringRef.current = false;
    return data.user;
  }, []);

  const login = useCallback(async ({ identifier, password }) => {
    if (isRestoringRef.current) {
      throw authErrorWithCode(
        "Estamos comprobando tu sesión. Espera un momento e inténtalo de nuevo.",
        "AUTH_LOADING",
      );
    }

    const sessionId = ++sessionRef.current;
    setAuthError("");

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

  const logout = useCallback(() => {
    try {
      clearStoredAccessToken();
    } catch {
      const message = "No se pudo cerrar sesión porque el navegador no permitió borrar los datos. Inténtalo de nuevo.";
      setAuthError(message);
      throw authErrorWithCode(message, "STORAGE_ERROR");
    }

    sessionRef.current += 1;
    isRestoringRef.current = false;
    setAuthError("");
    setUser(null);
    setIsAuthLoading(false);
  }, []);

  const dismissAuthError = useCallback(() => setAuthError(""), []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAuthLoading,
      authError,
      login,
      establishSession,
      logout,
      dismissAuthError,
    }),
    [user, isAuthLoading, authError, login, logout, dismissAuthError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
