export const LIBRARY_STATUSES = [
  ["all", "TODOS"],
  ["reviewed", "RESEÑADOS"],
  ["playing", "JUGANDO"],
  ["completed", "COMPLETADOS"],
  ["on_hold", "EN PAUSA"],
  ["dropped", "ABANDONADOS"],
  ["plan_to_play", "POR JUGAR"],
  ["pending", "PENDIENTES"],
];

export const LIBRARY_SORTS = [
  ["updated_desc", "RECIENTES"],
  ["title_asc", "TÍTULO A-Z"],
  ["year_desc", "AÑO (NUEVO)"],
  ["year_asc", "AÑO (VIEJO)"],
];

export function isReviewed(entry) {
  return entry.reviewed === true || entry.status === "reviewed";
}

export function matchesStatus(entry, status) {
  return status === "all" || (status === "reviewed" ? isReviewed(entry) : entry.status === status);
}

function compareTitle(a, b) {
  return (a.title || "").localeCompare(b.title || "", "es", { sensitivity: "base" });
}

function compareUpdated(a, b) {
  return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
}

function compareYear(a, b, descending) {
  const first = Number(a.year);
  const second = Number(b.year);
  const validFirst = Number.isFinite(first);
  const validSecond = Number.isFinite(second);
  if (!validFirst || !validSecond) return validFirst ? -1 : validSecond ? 1 : 0;
  return descending ? second - first : first - second;
}

export function sortLibrary(entries, sortBy) {
  return [...entries].sort((a, b) => {
    if (sortBy === "title_asc") return compareTitle(a, b) || compareUpdated(a, b);
    if (sortBy === "year_desc") return compareYear(a, b, true) || compareTitle(a, b);
    if (sortBy === "year_asc") return compareYear(a, b, false) || compareTitle(a, b);
    return compareUpdated(a, b);
  });
}

export function filterLibrary(entries, { status, query, onlyFavorites, sortBy }) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = entries.filter((entry) => {
    if (!matchesStatus(entry, status)) return false;
    if (onlyFavorites && !entry.favorite) return false;
    return !normalizedQuery || (entry.title || "").toLocaleLowerCase().includes(normalizedQuery);
  });
  return sortLibrary(filtered, sortBy);
}

export function countByStatus(entries) {
  return Object.fromEntries(LIBRARY_STATUSES.map(([status]) => [status, entries.filter((entry) => matchesStatus(entry, status)).length]));
}
