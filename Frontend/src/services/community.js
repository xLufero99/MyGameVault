import { getStoredAccessToken } from "./auth";
const rawApiUrl = import.meta.env.VITE_API_URL ?? "";
const API_URL = rawApiUrl.endsWith("/") ? rawApiUrl.slice(0, -1) : rawApiUrl;
export async function searchUsers(query, { signal } = {}) {
  const params = new URLSearchParams({ q: query, limit: "20" });
  const response = await fetch(`${API_URL}/api/users/search?${params}`, { signal, headers: { Accept: "application/json", ...(getStoredAccessToken() ? { Authorization: `Bearer ${getStoredAccessToken()}` } : {}) } });
  const payload = await response.json().catch(() => ([]));
  if (!response.ok) throw new Error(payload.detail || `Error HTTP: ${response.status}`);
  return payload;
}
