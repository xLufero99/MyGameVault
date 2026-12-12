export function isValidScore(score) {
  return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 10;
}

export function scoreColor(score) {
  if (!isValidScore(score)) return 'var(--px-muted)';
  if (score >= 8) return 'var(--px-green)';
  if (score >= 6) return 'var(--px-yellow)';
  return 'var(--px-red)';
}
