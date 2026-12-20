// src/services/api.js
import { getStoredAccessToken } from "./auth.js";

function trimTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end -= 1;
  return value.slice(0, end);
}

const API_URL = trimTrailingSlashes(import.meta.env.VITE_API_URL ?? "");

/**
 * Prueba la conexión con el endpoint /health del backend
 */
export async function checkHealth() {
  try {
    if (!API_URL) {
      throw new Error(
        "VITE_API_URL no está definida. Crea Frontend/.env (copia de .env.example) y reinicia/recompila el proyecto."
      );
    }

    // Aquí hacemos la concatenación de la variable de entorno + la ruta
    const response = await fetch(`${API_URL}/health`);
    
    if (!response.ok) {
      throw new Error(`Error HTTP: ${response.status}`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error en checkHealth:", error);
    throw error;
  }
}

export async function getDiscoverGames({ search = "", page = 1, size = 40, genre = "", platform = "", year = "", ordering = "", signal } = {}) {
  if (!API_URL) throw new Error("VITE_API_URL no está definida");
  const params = new URLSearchParams({ page, size });
  if (search.trim()) params.set("search", search.trim());
  if (genre) params.set("genre", genre);
  if (platform) params.set("platform", platform);
  if (year) params.set("year", year);
  if (ordering) params.set("ordering", ordering);
  const response = await fetch(`${API_URL}/api/games/discover?${params}`, { signal });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail ?? `Error HTTP: ${response.status}`);
  }
  return response.json();
}

export async function importRawgGame(externalId) {
  if (!API_URL) throw new Error("VITE_API_URL no está definida");
  const response = await fetch(`${API_URL}/api/admin/games/import/${encodeURIComponent(externalId)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getStoredAccessToken()}` },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function getDiscoverGame(gameId, { signal } = {}) {
  if (!API_URL) throw new Error("VITE_API_URL no está definida");
  const response = await fetch(`${API_URL}/api/games/discover/${encodeURIComponent(gameId)}`, { signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.detail ?? `Error HTTP: ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function getGameMedia(gameId, resource, { signal } = {}) {
  const response = await fetch(`${API_URL}/api/games/discover/${encodeURIComponent(gameId)}/${resource}`, { signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload.results ?? [];
}

export async function createReview({ externalId, content }) {
  const response = await fetch(`${API_URL}/api/reviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredAccessToken()}` },
    body: JSON.stringify({ external_id: Number(externalId), content }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function createRating({ externalId, value }) {
  const response = await fetch(`${API_URL}/api/ratings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredAccessToken()}` },
    body: JSON.stringify({ external_id: Number(externalId), value }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function createReviewWithRating({ externalId, rating, content }) {
  const response = await fetch(`${API_URL}/api/reviews/with-rating`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredAccessToken()}` },
    body: JSON.stringify({ external_id: Number(externalId), rating: rating || undefined, content: content || undefined }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function getReviews(gameId) {
  const response = await fetch(`${API_URL}/api/reviews/games/${encodeURIComponent(gameId)}`);
  const payload = await response.json().catch(() => ([]));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function getReviewsByExternalId(externalId) {
  const token = getStoredAccessToken();
  const response = await fetch(`${API_URL}/api/reviews/external/${encodeURIComponent(externalId)}`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  const payload = await response.json().catch(() => ([]));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function updateReview(reviewId, changes) {
  const response = await fetch(`${API_URL}/api/reviews/${encodeURIComponent(reviewId)}`, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredAccessToken()}` }, body: JSON.stringify(changes) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function deleteReview(reviewId) {
  const response = await fetch(`${API_URL}/api/reviews/${encodeURIComponent(reviewId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${getStoredAccessToken()}` } });
  if (!response.ok) { const payload = await response.json().catch(() => ({})); throw new Error(payload.detail ?? `Error HTTP: ${response.status}`); }
}

export async function toggleReviewLike(reviewId, liked) {
  const response = await fetch(`${API_URL}/api/reviews/${encodeURIComponent(reviewId)}/like`, { method: liked ? "DELETE" : "POST", headers: { Authorization: `Bearer ${getStoredAccessToken()}` } });
  if (!response.ok) { const payload = await response.json().catch(() => ({})); throw new Error(payload.detail ?? `Error HTTP: ${response.status}`); }
}

export async function getLibrary({ signal } = {}) {
  const response = await fetch(`${API_URL}/api/lists`, {
    headers: { Authorization: `Bearer ${getStoredAccessToken()}` },
    signal,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.detail ?? `Error HTTP: ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function addToLibrary({ externalId, status = "plan_to_play", favorite = false }) {
  const response = await fetch(`${API_URL}/api/lists`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredAccessToken()}` }, body: JSON.stringify({ external_id: Number(externalId), status, favorite }) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}

export async function deleteFromLibrary(entryId) {
  const response = await fetch(`${API_URL}/api/lists/${entryId}`, { method: "DELETE", headers: { Authorization: `Bearer ${getStoredAccessToken()}` } });
  if (!response.ok) { const payload = await response.json().catch(() => ({})); throw new Error(payload.detail ?? `Error HTTP: ${response.status}`); }
}

export async function updateLibraryEntry(entryId, changes) {
  const response = await fetch(`${API_URL}/api/lists/${entryId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredAccessToken()}` },
    body: JSON.stringify(changes),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Error HTTP: ${response.status}`);
  return payload;
}
