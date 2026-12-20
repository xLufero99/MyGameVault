export const DEFAULT_AUTH_REDIRECT = "/games";

const AUTH_PATHS = new Set(["/login", "/register", "/registro"]);
const USER_PATH_PATTERN = /^\/users\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USER_LIBRARY_PATH_PATTERN = /^\/users\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/library$/i;

// Rutas de retorno permitidas tras login. /admin se incluye solo porque la ruta existe hoy.
const ALLOWED_STATIC_PATHS = new Set(["/", "/home", "/games", "/vault", "/lista", "/profile", "/perfil", "/admin"]);

function normalizePathname(pathname) {
  if (pathname === "/") return "/";
  let end = pathname.length;
  while (end > 0 && pathname[end - 1] === "/") end -= 1;
  return pathname.slice(0, end) || "/";
}

function isAllowedPathname(pathname) {
  const normalized = normalizePathname(pathname);
  if (AUTH_PATHS.has(normalized)) return false;
  if (ALLOWED_STATIC_PATHS.has(normalized)) return true;
  if (/^\/games\/[^/]+$/.test(normalized)) return true;
  if (USER_PATH_PATTERN.test(normalized)) return true;
  if (USER_LIBRARY_PATH_PATTERN.test(normalized)) return true;
  return false;
}

function getReturnCandidate(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const pathname = typeof value.pathname === "string" ? value.pathname : "";
  const search = typeof value.search === "string" ? value.search : "";
  const hash = typeof value.hash === "string" ? value.hash : "";
  return `${pathname}${search}${hash}`;
}

function isUnsafeReturnCandidate(candidate) {
  return !candidate
    || candidate.length > 2048
    || /[\u0000-\u001f\u007f\\]/.test(candidate)
    || !candidate.startsWith("/")
    || candidate.startsWith("//")
    || /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(candidate);
}

export function sanitizeReturnTo(value) {
  const candidate = getReturnCandidate(value);
  if (isUnsafeReturnCandidate(candidate)) return DEFAULT_AUTH_REDIRECT;

  try {
    const url = new URL(candidate, "https://mygamevault.local");
    if (url.origin !== "https://mygamevault.local") return DEFAULT_AUTH_REDIRECT;
    if (!isAllowedPathname(url.pathname)) return DEFAULT_AUTH_REDIRECT;
    const pathname = normalizePathname(url.pathname);
    return `${pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_AUTH_REDIRECT;
  }
}

export function getLocationFrom(location) {
  if (!location || typeof location !== "object") return null;
  const pathname = typeof location.pathname === "string" ? location.pathname : "";
  if (!pathname.startsWith("/")) return null;
  const search = typeof location.search === "string" ? location.search : "";
  const hash = typeof location.hash === "string" ? location.hash : "";
  return `${pathname}${search}${hash}`;
}
