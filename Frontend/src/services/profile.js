import { AuthApiError, getStoredAccessToken } from "./auth";

const rawApiUrl = import.meta.env.VITE_API_URL ?? "";
const API_URL = rawApiUrl.endsWith("/") ? rawApiUrl.slice(0, -1) : rawApiUrl;
const DEFAULT_TIMEOUT_MS = 15000;

export const AVATAR_URL_MAX_LENGTH = 500;
export const BIO_MAX_LENGTH = 2000;
const VISIBILITY_VALUES = new Set(["public", "private"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAT_KEYS = [
  "library_count",
  "completed_count",
  "favorite_count",
  "ratings_count",
  "reviews_count",
];
const LIBRARY_STATUS_VALUES = new Set(["playing", "completed", "plan_to_play", "pending", "on_hold", "dropped", "reviewed"]);
const LIBRARY_COUNT_KEYS = [...LIBRARY_STATUS_VALUES, "favorites", "reviewed"];

export const PUBLIC_LIBRARY_CATEGORIES = [
  { key: "favorites", label: "FAVORITOS", status: null, indicator: "text-vault-yellow", glow: "rgba(255,235,59,0.7)" },
  { key: "reviewed", label: "RESEÑADOS", status: "reviewed", indicator: "text-vault-primary", glow: "rgba(224,64,251,0.7)" },
  { key: "playing", label: "JUGANDO", status: "playing", indicator: "text-vault-cyan", glow: "rgba(0,229,255,0.7)" },
  { key: "plan_to_play", label: "POR JUGAR", status: "plan_to_play", indicator: "text-vault-primary", glow: "rgba(224,64,251,0.7)" },
  { key: "completed", label: "COMPLETADOS", status: "completed", indicator: "text-vault-green", glow: "rgba(105,255,71,0.7)" },
  { key: "on_hold", label: "PAUSADOS", status: "on_hold", indicator: "text-vault-yellow", glow: "rgba(255,235,59,0.7)" },
  { key: "dropped", label: "ABANDONADOS", status: "dropped", indicator: "text-vault-red", glow: "rgba(255,71,87,0.7)" },
];

export const PUBLIC_LIBRARY_FILTERS = new Set(["all", ...PUBLIC_LIBRARY_CATEGORIES.map((category) => category.key)]);

export class ProfileApiError extends AuthApiError {
  constructor({
    message,
    status = 0,
    code = "",
    fieldErrors = {},
    isNetworkError = false,
    isTimeout = false,
    isAborted = false,
  }) {
    super({
      message,
      status,
      code,
      fieldErrors,
      isNetworkError,
      isTimeout,
    });
    this.name = "ProfileApiError";
    this.isAborted = isAborted;
  }
}

function getApiUrl() {
  if (!API_URL) {
    throw new ProfileApiError({
      message: "La configuración de la API no está disponible. Intenta nuevamente más tarde.",
      code: "CONFIG_ERROR",
    });
  }
  return API_URL;
}

function invalidResponseError() {
  return new ProfileApiError({
    message: "La respuesta del servidor no es válida.",
    code: "INVALID_RESPONSE",
  });
}

function timeoutError() {
  return new ProfileApiError({
    message: "La solicitud tardó demasiado. Comprueba tu conexión e inténtalo de nuevo.",
    code: "TIMEOUT",
    isTimeout: true,
  });
}

function networkError() {
  return new ProfileApiError({
    message: "No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.",
    code: "NETWORK_ERROR",
    isNetworkError: true,
  });
}

function abortedError() {
  return new ProfileApiError({
    message: "La solicitud fue cancelada.",
    code: "ABORTED",
    isAborted: true,
  });
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNullableString(value) {
  return value === null || typeof value === "string";
}

export function isValidAvatarUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  try {
    const url = new URL(trimmed);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validateProfile(payload) {
  if (!isPlainObject(payload)) throw invalidResponseError();
  if (typeof payload.id !== "string" || !payload.id.trim()) throw invalidResponseError();
  if (typeof payload.username !== "string" || !payload.username.trim()) throw invalidResponseError();
  if (!isNullableString(payload.avatar_url)) throw invalidResponseError();
  if (!isNullableString(payload.bio)) throw invalidResponseError();
  if (!VISIBILITY_VALUES.has(payload.profile_visibility)) throw invalidResponseError();
  if (!VISIBILITY_VALUES.has(payload.reviewed_games_visibility)) throw invalidResponseError();
  if (typeof payload.created_at !== "string" || !payload.created_at.trim()) throw invalidResponseError();

  return {
    id: payload.id,
    username: payload.username,
    avatar_url: payload.avatar_url,
    bio: payload.bio,
    profile_visibility: payload.profile_visibility,
    reviewed_games_visibility: payload.reviewed_games_visibility,
    created_at: payload.created_at,
  };
}

function validateUserRead(payload) {
  if (!isPlainObject(payload)) throw invalidResponseError();
  if (typeof payload.id !== "string" || !payload.id.trim()) throw invalidResponseError();
  if (typeof payload.username !== "string" || !payload.username.trim()) throw invalidResponseError();
  if (typeof payload.email !== "string" || !payload.email.trim()) throw invalidResponseError();
  if (!isNullableString(payload.avatar_url)) throw invalidResponseError();
  if (!isNullableString(payload.bio)) throw invalidResponseError();
  if (!VISIBILITY_VALUES.has(payload.profile_visibility)) throw invalidResponseError();
  if (!VISIBILITY_VALUES.has(payload.reviewed_games_visibility)) throw invalidResponseError();
  if (typeof payload.role !== "string" || !payload.role.trim()) throw invalidResponseError();
  if (typeof payload.created_at !== "string" || !payload.created_at.trim()) throw invalidResponseError();
  return payload;
}

function validateStats(payload) {
  if (!isPlainObject(payload)) throw invalidResponseError();

  const stats = {};
  for (const key of STAT_KEYS) {
    const value = payload[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
      throw invalidResponseError();
    }
    stats[key] = value;
  }

  if (!Object.prototype.hasOwnProperty.call(payload, "favorite_genre")) {
    throw invalidResponseError();
  }
  const favoriteGenre = payload.favorite_genre;
  if (favoriteGenre !== null && (typeof favoriteGenre !== "string" || !favoriteGenre.trim())) {
    throw invalidResponseError();
  }
  stats.favorite_genre = favoriteGenre === null ? null : favoriteGenre;

  return stats;
}

function isNonNegativeInteger(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function validatePublicLibrary(payload) {
  if (!isPlainObject(payload)) throw invalidResponseError();
  if (!Array.isArray(payload.items)) throw invalidResponseError();
  if (!isNonNegativeInteger(payload.total) || !isNonNegativeInteger(payload.page) || payload.page < 1) throw invalidResponseError();
  if (!isNonNegativeInteger(payload.size) || payload.size < 1 || payload.size > 100) throw invalidResponseError();
  if (!isNonNegativeInteger(payload.pages)) throw invalidResponseError();
  const expectedPages = payload.total === 0 ? 0 : Math.ceil(payload.total / payload.size);
  if (payload.pages !== expectedPages) throw invalidResponseError();
  if (!isPlainObject(payload.counts)) throw invalidResponseError();
  if (typeof payload.reviewed_private !== "boolean") throw invalidResponseError();

  const counts = {};
  for (const key of LIBRARY_COUNT_KEYS) {
    if (!isNonNegativeInteger(payload.counts[key])) throw invalidResponseError();
    counts[key] = payload.counts[key];
  }

  const items = payload.items.map((item) => {
    if (!isPlainObject(item)) throw invalidResponseError();
    if (typeof item.game_id !== "string" || !isValidUserId(item.game_id)) throw invalidResponseError();
    if (item.external_id !== null && (typeof item.external_id !== "number" || !Number.isInteger(item.external_id) || item.external_id < 1)) throw invalidResponseError();
    if (typeof item.title !== "string" || !item.title.trim()) throw invalidResponseError();
    if (!isNullableString(item.cover_url)) throw invalidResponseError();
    if (typeof item.status !== "string" || !LIBRARY_STATUS_VALUES.has(item.status)) throw invalidResponseError();
    if (typeof item.favorite !== "boolean") throw invalidResponseError();
    if (typeof item.reviewed !== "boolean") throw invalidResponseError();
    return {
      game_id: item.game_id,
      external_id: item.external_id,
      title: item.title,
      cover_url: item.cover_url,
      status: item.status,
      favorite: item.favorite,
      reviewed: item.reviewed,
    };
  });

  return {
    items,
    total: payload.total,
    page: payload.page,
    size: payload.size,
    pages: payload.pages,
    counts,
    reviewed_private: payload.reviewed_private,
  };
}

function fieldFromLoc(loc) {
  if (!Array.isArray(loc)) return null;
  const known = new Set(["avatar_url", "bio", "profile_visibility"]);
  for (let i = loc.length - 1; i >= 0; i -= 1) {
    const part = loc[i];
    if (typeof part === "string" && known.has(part)) return part;
  }
  return null;
}

function translateValidationMessage(field, message) {
  const lower = typeof message === "string" ? message.toLowerCase() : "";

  if (field === "avatar_url") {
    if (lower.includes("at most") || lower.includes("500")) {
      return `La URL del avatar no puede superar los ${AVATAR_URL_MAX_LENGTH} caracteres.`;
    }
    return "Revisa la URL del avatar.";
  }
  if (field === "bio") {
    if (lower.includes("at most") || lower.includes("2000")) {
      return `La biografía no puede superar los ${BIO_MAX_LENGTH} caracteres.`;
    }
    return "Revisa la biografía.";
  }
  if (field === "profile_visibility") return "Selecciona una visibilidad válida.";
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

function httpError(response, payload) {
  const fieldErrors = response.status === 422 ? buildFieldErrors(payload) : {};
  let message = "No se pudo completar la solicitud. Inténtalo de nuevo.";

  if (response.status === 401) {
    message = "Tu sesión ha expirado o no es válida. Inicia sesión de nuevo.";
  } else if (response.status === 403) {
    message = "No tienes permisos para acceder a este perfil.";
  } else if (response.status === 404) {
    message = "Usuario no encontrado.";
  } else if (response.status === 422) {
    message = Object.keys(fieldErrors).length > 0
      ? "Revisa los campos marcados."
      : "Algunos datos no son válidos. Revisa el formulario.";
  } else if (response.status >= 500) {
    message = "No se pudo completar la solicitud por un problema del servidor. Inténtalo más tarde.";
  }

  return new ProfileApiError({
    message,
    status: response.status,
    code: typeof payload?.code === "string" ? payload.code : `HTTP_${response.status}`,
    fieldErrors,
  });
}

async function requestJson(
  path,
  { method = "GET", body, signal, timeoutMs = DEFAULT_TIMEOUT_MS, requireToken = false } = {},
) {
  const url = `${getApiUrl()}${path}`;
  const token = getStoredAccessToken();

  if (requireToken && !token) {
    throw new ProfileApiError({
      message: "Tu sesión no es válida. Inicia sesión de nuevo.",
      status: 401,
      code: "NO_TOKEN",
    });
  }

  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  let timedOut = false;
  let externalAborted = false;
  let timeoutId = null;

  const onExternalAbort = () => {
    externalAborted = true;
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      externalAborted = true;
      controller.abort();
    } else {
      signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  if (externalAborted) {
    if (signal) signal.removeEventListener("abort", onExternalAbort);
    throw abortedError();
  }

  let rejectAbort = null;
  const abortPromise = new Promise((_, reject) => {
    rejectAbort = reject;
  });

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
      reject(timeoutError());
    }, timeoutMs);
  });

  const originalOnExternalAbort = onExternalAbort;
  const abortHandler = () => {
    originalOnExternalAbort();
    rejectAbort?.(abortedError());
  };
  if (signal) {
    signal.removeEventListener("abort", originalOnExternalAbort);
    signal.addEventListener("abort", abortHandler, { once: true });
  }

  let response;
  let payload;
  try {
    response = await Promise.race([
      fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      }),
      timeoutPromise,
      abortPromise,
    ]);
    payload = await Promise.race([
      parseJsonSafe(response),
      timeoutPromise,
      abortPromise,
    ]);
  } catch (error) {
    if (error instanceof ProfileApiError) throw error;
    if (timedOut) throw timeoutError();
    if (externalAborted || error?.name === "AbortError" || controller.signal.aborted) {
      throw abortedError();
    }
    throw networkError();
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", abortHandler);
  }

  if (response.ok) return payload;
  throw httpError(response, payload);
}

export function isValidUserId(userId) {
  return typeof userId === "string" && UUID_PATTERN.test(userId.trim());
}

function validateUserId(userId) {
  if (!isValidUserId(userId)) {
    throw new ProfileApiError({
      message: "El identificador de usuario no es válido.",
      status: 422,
      code: "INVALID_USER_ID",
    });
  }
}

export async function getProfile(userId, { signal } = {}) {
  validateUserId(userId);
  const payload = await requestJson(`/api/users/${encodeURIComponent(userId.trim())}`, { signal });
  return validateProfile(payload);
}

export async function getUserStats(userId, { signal } = {}) {
  validateUserId(userId);
  const payload = await requestJson(`/api/users/${encodeURIComponent(userId.trim())}/stats`, { signal });
  return validateStats(payload);
}

export async function getUserLibrary(userId, { page = 1, size = 24, signal } = {}) {
  validateUserId(userId);
  if (!Number.isInteger(page) || page < 1) {
    throw new ProfileApiError({
      message: "El número de página no es válido.",
      status: 422,
      code: "INVALID_PAGE",
    });
  }
  if (!Number.isInteger(size) || size < 1 || size > 100) {
    throw new ProfileApiError({
      message: "El tamaño de página no es válido.",
      status: 422,
      code: "INVALID_SIZE",
    });
  }
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  const payload = await requestJson(`/api/users/${encodeURIComponent(userId.trim())}/library?${params}`, { signal });
  return validatePublicLibrary(payload);
}

export async function updateMyProfile(changes, { signal } = {}) {
  if (!isPlainObject(changes)) {
    throw new ProfileApiError({
      message: "Los datos del perfil no son válidos.",
      status: 422,
      code: "VALIDATION_ERROR",
    });
  }

  const body = {};
  const fieldErrors = {};

  if (Object.prototype.hasOwnProperty.call(changes, "avatar_url")) {
    const value = changes.avatar_url;
    if (value === null) {
      body.avatar_url = null;
    } else if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length > AVATAR_URL_MAX_LENGTH) {
        fieldErrors.avatar_url = `La URL del avatar no puede superar los ${AVATAR_URL_MAX_LENGTH} caracteres.`;
      } else if (trimmed && !isValidAvatarUrl(trimmed)) {
        fieldErrors.avatar_url = "Usa una URL http:// o https:// válida o deja el campo vacío.";
      } else {
        body.avatar_url = trimmed || null;
      }
    } else {
      fieldErrors.avatar_url = "Usa una URL http:// o https:// válida o deja el campo vacío.";
    }
  }

  if (Object.prototype.hasOwnProperty.call(changes, "bio")) {
    const value = changes.bio;
    if (value === null) {
      body.bio = null;
    } else if (typeof value === "string") {
      if (value.length > BIO_MAX_LENGTH) {
        fieldErrors.bio = `La biografía no puede superar los ${BIO_MAX_LENGTH} caracteres.`;
      } else {
        body.bio = value.trim() === "" ? null : value;
      }
    } else {
      fieldErrors.bio = "La biografía no es válida.";
    }
  }

  if (Object.prototype.hasOwnProperty.call(changes, "profile_visibility")) {
    const value = changes.profile_visibility;
    if (VISIBILITY_VALUES.has(value)) {
      body.profile_visibility = value;
    } else {
      fieldErrors.profile_visibility = "Selecciona una visibilidad válida.";
    }
  }

  if (Object.prototype.hasOwnProperty.call(changes, "reviewed_games_visibility")) {
    if (VISIBILITY_VALUES.has(changes.reviewed_games_visibility)) body.reviewed_games_visibility = changes.reviewed_games_visibility;
    else fieldErrors.reviewed_games_visibility = "Selecciona una visibilidad válida.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new ProfileApiError({
      message: "Revisa los campos marcados.",
      status: 422,
      code: "VALIDATION_ERROR",
      fieldErrors,
    });
  }

  if (Object.keys(body).length === 0) {
    throw new ProfileApiError({
      message: "No hay cambios para guardar.",
      status: 422,
      code: "NO_CHANGES",
    });
  }

  const payload = await requestJson("/api/users/me", {
    method: "PATCH",
    body,
    signal,
    requireToken: true,
  });
  return validateUserRead(payload);
}
