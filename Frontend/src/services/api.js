// src/services/api.js

const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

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

export async function getDiscoverGames({ search = "", page = 1, size = 40, genre = "", platform = "", year = "" } = {}) {
  if (!API_URL) throw new Error("VITE_API_URL no está definida");
  const params = new URLSearchParams({ page, size });
  if (search.trim()) params.set("search", search.trim());
  if (genre) params.set("genre", genre);
  if (platform) params.set("platform", platform);
  if (year) params.set("year", year);
  const response = await fetch(`${API_URL}/api/games/discover?${params}`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail ?? `Error HTTP: ${response.status}`);
  }
  return response.json();
}
