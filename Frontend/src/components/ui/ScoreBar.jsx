import { isValidScore, scoreColor } from '../../utils/score.js';

function shadowWithAlpha(color, alphaPercent) {
  return `0 0 8px color-mix(in srgb, ${color} ${alphaPercent}%, transparent)`;
}

const SCORE_BAR_HEIGHTS = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-4',
};

export function ScoreBar({ score, size = 'md', showLabel = true }) {
  const valid = isValidScore(score);
  const color = scoreColor(score);
  const h = SCORE_BAR_HEIGHTS[size] || SCORE_BAR_HEIGHTS.md;
  const pct = valid ? (score / 10) * 100 : 0;
  const label = valid ? score.toFixed(1) : '—';
  const ariaLabel = valid ? `Puntuación ${label} sobre 10` : 'Sin puntuación';

  return (
    <div className="flex items-center gap-2" role="img" aria-label={ariaLabel}>
      <div className={`flex-1 bg-vault-card2 border border-vault-border ${h} relative overflow-hidden`} aria-hidden="true">
        {valid && (
          <div
            className={`${h} transition-all duration-700`}
            style={{ width: `${pct}%`, background: color, boxShadow: shadowWithAlpha(color, 50) }}
          />
        )}
      </div>
      {(showLabel || !valid) && (
        <span
          className="font-mono-custom font-bold text-sm w-8 text-right tabular-nums"
          style={{ color, textShadow: valid ? shadowWithAlpha(color, 50) : 'none' }}
          aria-hidden="true"
        >
          {label}
        </span>
      )}
    </div>
  );
}

const SCORE_BADGE_BACKGROUNDS = {
  green: '#0d2a08',
  yellow: '#2a2508',
  red: '#2a0808',
  neutral: 'var(--px-card2)',
};

function badgeBackground(score, maxScore) {
  const ratio = score / maxScore;
  if (ratio >= 0.8) return SCORE_BADGE_BACKGROUNDS.green;
  if (ratio >= 0.6) return SCORE_BADGE_BACKGROUNDS.yellow;
  return SCORE_BADGE_BACKGROUNDS.red;
}

const SCORE_BADGE_SIZES = {
  xs: 'text-xs px-1 py-0.5',
  sm: 'text-xs px-2 py-1',
  md: 'text-base px-3 py-1.5',
  lg: 'text-2xl px-4 py-2',
};

export function ScoreBadge({ score, size = 'sm', maxScore = 10 }) {
  const valid = isValidScore(score) && score <= maxScore;
  const color = scoreColor(score);
  const normalizedColor = getScoreBadgeColor(score, maxScore, valid, color);
  const background = valid ? badgeBackground(score, maxScore) : SCORE_BADGE_BACKGROUNDS.neutral;
  const sz = SCORE_BADGE_SIZES[size] || SCORE_BADGE_SIZES.sm;
  const label = valid ? score.toFixed(1) : '—';
  const ariaLabel = valid ? `Puntuación ${label} sobre ${maxScore}` : 'Sin puntuación';

  return (
    <span
      className={`font-mono-custom font-bold border ${sz} leading-none inline-block`}
      style={{
        color: normalizedColor,
        background,
        borderColor: normalizedColor,
        boxShadow: valid ? shadowWithAlpha(normalizedColor, 31) : 'none',
      }}
      role="img"
      aria-label={ariaLabel}
    >
      <span aria-hidden="true">{label}</span>
    </span>
  );
}

function getScoreBadgeColor(score, maxScore, valid, fallbackColor) {
  if (!valid) return fallbackColor;
  if (score >= maxScore * 0.8) return 'var(--px-green)';
  if (score >= maxScore * 0.6) return 'var(--px-yellow)';
  return 'var(--px-red)';
}
