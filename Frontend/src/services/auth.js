import { getStoredAccessToken as getStoredAccessTokenValue, clearStoredAccessToken as clearStoredAccessTokenValue, storeAccessToken as storeAccessTokenValue, getStoredAuthSession, storeAuthSession, isSessionExpired, getJwtExpirationMs, computeAccessTokenExpiresAtMs } from "./authStorage";

function trimTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end -= 1;
  return value.slice(0, end);
}

const API_URL = trimTrailingSlashes(import.meta.env.VITE_API_URL ?? "");
const DEFAULT_TIMEOUT_MS = 15000;

export class AuthApiError extends Error {
  constructor({
    message,
    status = 0,
    code = "",
    fieldErrors = {},
    isNetworkError = false,
    isTimeout = false,
  }) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.isNetworkError = isNetworkError;
    this.isTimeout = isTimeout;
  }
}

function getApiUrl() {
  if (!API_URL) {
    throw new AuthApiError({
      message: "La configuración de la API no está disponible. Intenta nuevamente más tarde.",
      code: "CONFIG_ERROR",
    });
  }
  return API_URL;
}

function invalidResponseError() {
  return new AuthApiError({
    message: "La respuesta del servidor no es válida.",
    code: "INVALID_RESPONSE",
  });
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateUserRead(payload) {
  if (!isPlainObject(payload)) throw invalidResponseError();
  if (typeof payload.id !== "string" || !payload.id.trim()) throw invalidResponseError();
  if (typeof payload.username !== "string" || !payload.username.trim()) throw invalidResponseError();
  if (typeof payload.email !== "string" || !payload.email.trim()) throw invalidResponseError();
  return payload;
}

function fieldFromLoc(loc) {
  if (!Array.isArray(loc)) return null;
  const known = new Set(["email", "username", "password", "identifier"]);
  for (let i = loc.length - 1; i >= 0; i -= 1) {
    const part = loc[i];
    if (typeof part === "string" && known.has(part)) return part;
  }
  return null;
}

function translateValidationMessage(field, message) {
  const lower = typeof message === "string" ? message.toLowerCase() : "";
  if (lower.includes("valid email")) return "Escribe un correo electrónico válido.";
  const lengthMessages = {
    username: "El nombre de usuario debe tener entre 3 y 30 caracteres.",
    password: "La contraseña debe tener entre 8 y 128 caracteres.",
    identifier: "El usuario o correo debe tener entre 3 y 255 caracteres.",
  };
  const rule = lengthMessages[field];
  const lengthError = lower.includes("at least") || lower.includes("at most") || lower.includes("least ") || lower.includes("most ");
  if (rule && lengthError) return rule;
  if (lower.includes("field required") || lower.includes("missing")) return "Este campo es obligatorio.";
  if (lower.includes("empty")) return "Este campo no puede estar vacío.";
  return "Revisa este campo.";
}

function buildFieldErrors(payload) {
  const fieldErrors = {};
  if (!payload || !Array.isArray(payload.errors)) return fieldErrors;
  for (const err of payload.errors) {
    const field = fieldFromLoc(err?.loc);
    if (!field || fieldErrors[field]) continue;
    fieldErrors[field] = translateValidationMessage(field, err?.msg);
  }
  return fieldErrors;
}

async function parseJsonSafe(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function timeoutError() {
  return new AuthApiError({
    message:
      "La solicitud tardó demasiado. No se puede confirmar si el servidor completó la operación; revisa antes de reintentar.",
    code: "TIMEOUT",
    isTimeout: true,
  });
}

function networkError() {
  return new AuthApiError({
    message: "No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.",
    code: "NETWORK_ERROR",
    isNetworkError: true,
  });
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  let timeoutId = null;
  let timedOut = false;

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      if (controller) controller.abort();
      reject(timeoutError());
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      fetch(url, controller ? { ...options, signal: controller.signal } : options),
      timeoutPromise,
    ]);
  } catch (error) {
    if (error instanceof AuthApiError) throw error;
    if (timedOut) throw timeoutError();
    throw networkError();
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

async function requestJson(path, options = {}, { timeoutMs = DEFAULT_TIMEOUT_MS, unauthorizedMessage = "No autorizado." } = {}) {
  const url = `${getApiUrl()}${path}`;
  const response = await fetchWithTimeout(url, options, timeoutMs);
  const payload = await parseJsonSafe(response);

  if (response.ok) return payload;

  const fieldErrors = response.status === 422 ? buildFieldErrors(payload) : {};
  const message = response.status === 401
    ? unauthorizedMessage
    : response.status === 409
      ? applyConflictErrors(payload, fieldErrors)
      : response.status === 422
        ? (Object.keys(fieldErrors).length ? "Revisa los campos marcados." : "Algunos datos no son válidos. Revisa el formulario.")
        : response.status >= 500
          ? "No se pudo completar la solicitud por un problema del servidor. Inténtalo más tarde."
          : "No se pudo completar la solicitud. Inténtalo de nuevo.";

  throw new AuthApiError({
    message,
    status: response.status,
    code: typeof payload?.code === "string" ? payload.code : `HTTP_${response.status}`,
    fieldErrors,
  });
}

function applyConflictErrors(payload, fieldErrors) {
  const detail = typeof payload?.detail === "string" ? payload.detail.toLowerCase() : "";
  const hasEmail = detail.includes("email");
  const hasUsername = detail.includes("username");
  if (hasEmail && !hasUsername) fieldErrors.email = "Este correo ya está registrado.";
  if (hasUsername && !hasEmail) fieldErrors.username = "Este nombre de usuario ya está registrado.";
  return hasEmail !== hasUsername ? "Revisa el campo marcado." : "El correo o nombre de usuario ya está registrado.";
}

export async function registerUser({ email, username, password }) {
  const payload = await requestJson("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, username, password }),
  });
  if (!isPlainObject(payload)) throw invalidResponseError();
  if (typeof payload.access_token !== "string" || !payload.access_token.trim()) {
    throw invalidResponseError();
  }
  return { ...payload, user: validateUserRead(payload.user) };
}

export async function loginUser({ identifier, password }) {
  const payload = await requestJson(
    "/api/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    },
    { unauthorizedMessage: "Usuario, correo o contraseña incorrectos." },
  );

  if (!isPlainObject(payload)) throw invalidResponseError();
  if (typeof payload.access_token !== "string" || !payload.access_token.trim()) {
    throw invalidResponseError();
  }

  const user = validateUserRead(payload.user);
  return { ...payload, user };
}

export async function requestPasswordReset(email) {
  return requestJson("/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword({ token, password }) {
  return requestJson("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });
}

export async function getCurrentUser(token) {
  if (!token || typeof token !== "string") {
    throw new AuthApiError({ message: "Sesión no válida.", status: 401, code: "NO_TOKEN" });
  }
  const payload = await requestJson(
    "/api/auth/me",
    {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    },
    { unauthorizedMessage: "Tu sesión ha expirado o no es válida." },
  );
  return validateUserRead(payload);
}

export {
  getStoredAccessTokenValue as getStoredAccessToken,
  clearStoredAccessTokenValue as clearStoredAccessToken,
  storeAccessTokenValue as storeAccessToken,
  getStoredAuthSession,
  storeAuthSession,
  isSessionExpired,
  getJwtExpirationMs,
  computeAccessTokenExpiresAtMs,
};
