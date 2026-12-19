export const CATALOG_GENRES = [
  { value: 'action', label: 'Acción' },
  { value: 'adventure', label: 'Aventura' },
  { value: 'role-playing-games-rpg', label: 'RPG' },
  { value: 'indie', label: 'Indie' },
  { value: 'shooter', label: 'Disparos' },
  { value: 'platformer', label: 'Plataformas' },
  { value: 'strategy', label: 'Estrategia' },
  { value: 'simulation', label: 'Simulación' },
  { value: 'puzzle', label: 'Puzles' },
  { value: 'racing', label: 'Carreras' },
  { value: 'sports', label: 'Deportes' },
  { value: 'fighting', label: 'Lucha' },
  { value: 'arcade', label: 'Arcade' },
  { value: 'casual', label: 'Casual' },
  { value: 'family', label: 'Familiar' },
  { value: 'board-games', label: 'Juegos de mesa' },
  { value: 'card', label: 'Cartas' },
  { value: 'educational', label: 'Educativo' },
  { value: 'massively-multiplayer', label: 'MMO' },
];

const LEGACY_GENRE_ALIASES = {
  // Alias legítimos / compatibilidad con enlaces antiguos.
  rpg: 'role-playing-games-rpg',
  'role-playing-games': 'role-playing-games-rpg',
  'board games': 'board-games',
  'massively multiplayer': 'massively-multiplayer',
};

export const CATALOG_PLATFORM_GROUPS = [
  {
    label: 'PC y escritorio',
    options: [
      { value: 'PC', label: 'PC' },
      { value: 'macOS', label: 'macOS' },
      { value: 'Linux', label: 'Linux' },
    ],
  },
  {
    label: 'PlayStation',
    options: [
      { value: 'PlayStation 5', label: 'PlayStation 5' },
      { value: 'PlayStation 4', label: 'PlayStation 4' },
    ],
  },
  {
    label: 'Xbox',
    options: [
      { value: 'Xbox Series', label: 'Xbox Series X/S' },
      { value: 'Xbox One', label: 'Xbox One' },
    ],
  },
  {
    label: 'Nintendo',
    options: [
      { value: 'Nintendo Switch', label: 'Nintendo Switch' },
    ],
  },
  {
    label: 'Móvil',
    options: [
      { value: 'Android', label: 'Android' },
      { value: 'iOS', label: 'iOS' },
    ],
  },
];

export const CATALOG_PLATFORMS = CATALOG_PLATFORM_GROUPS.flatMap((group) =>
  group.options.map((option) => ({ ...option, group: group.label })),
);

export const GENRE_VALUES = new Set(CATALOG_GENRES.map((g) => g.value));
export const PLATFORM_VALUES = new Set(CATALOG_PLATFORMS.map((p) => p.value));

const GENRE_LABELS = new Map(CATALOG_GENRES.map((g) => [g.value, g.label]));
const PLATFORM_LABELS = new Map(CATALOG_PLATFORMS.map((p) => [p.value, p.label]));

export function getGenreLabel(value) {
  return GENRE_LABELS.get(value) || value;
}

export function getPlatformLabel(value) {
  return PLATFORM_LABELS.get(value) || value;
}

export function normalizeGenreValue(value) {
  if (typeof value !== 'string') return '';
  const raw = value.trim().toLowerCase();
  if (!raw) return '';
  const hyphenated = raw.replace(/\s+/g, '-');
  const aliased = LEGACY_GENRE_ALIASES[raw] || LEGACY_GENRE_ALIASES[hyphenated] || hyphenated;
  return GENRE_VALUES.has(aliased) ? aliased : '';
}

export function serializeGenreParam(value) {
  return normalizeGenreValue(value);
}

export function normalizeSelectedPlatform(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return PLATFORM_VALUES.has(trimmed) ? trimmed : '';
}
