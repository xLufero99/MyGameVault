const ACCESS_TOKEN_KEY = "access_token";
const ACCESS_TOKEN_EXPIRES_AT_KEY = "access_token_expires_at";

function decodeBase64Url(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  if (typeof globalThis.atob !== "function") return null;
  return globalThis.atob(padded);
}

export function getJwtExpirationMs(token) {
  if (typeof token !== "string" || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    const exp = payload?.exp;
    if (typeof exp !== "number" || !Number.isFinite(exp) || exp <= 0) return null;
    return Math.floor(exp * 1000);
  } catch {
    return null;
  }
}

export function computeAccessTokenExpiresAtMs({ token, expiresInSeconds, now = Date.now() }) {
  const jwtExpMs = getJwtExpirationMs(token);
  const hasExpiresIn = typeof expiresInSeconds === "number" && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0;
  const expiresInMs = hasExpiresIn ? now + Math.floor(expiresInSeconds * 1000) : null;

  if (jwtExpMs && expiresInMs) return Math.min(jwtExpMs, expiresInMs);
  if (expiresInMs) return expiresInMs;
  return jwtExpMs;
}

function readExpiresAtMs() {
  try {
    const raw = localStorage.getItem(ACCESS_TOKEN_EXPIRES_AT_KEY);
    if (!raw) return null;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return null;
    return Math.floor(value);
  } catch {
    return null;
  }
}

export function getStoredAccessToken() {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredAuthSession() {
  const token = getStoredAccessToken();
  return { token, expiresAtMs: token ? readExpiresAtMs() : null };
}

export function storeAccessToken(token) {
  localStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function storeAuthSession({ accessToken, expiresInSeconds }) {
  const expiresAtMs = computeAccessTokenExpiresAtMs({ token: accessToken, expiresInSeconds });
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (expiresAtMs) {
      localStorage.setItem(ACCESS_TOKEN_EXPIRES_AT_KEY, String(expiresAtMs));
    } else {
      localStorage.removeItem(ACCESS_TOKEN_EXPIRES_AT_KEY);
    }
  } catch (error) {
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(ACCESS_TOKEN_EXPIRES_AT_KEY);
    } catch {
      // ignore cleanup failure
    }
    throw error;
  }
}

export function clearStoredAccessToken() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(ACCESS_TOKEN_EXPIRES_AT_KEY);
}

export function isSessionExpired(expiresAtMs, now = Date.now()) {
  return typeof expiresAtMs === "number" && Number.isFinite(expiresAtMs) && expiresAtMs <= now;
}
