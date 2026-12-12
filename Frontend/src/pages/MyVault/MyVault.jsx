import { useState } from 'react';
import { Link } from 'react-router';
import { games, userProfile } from '../../data/games.js';
import { ScoreBadge } from '../../components/ui/ScoreBar.jsx';

const STATUS_TABS = [
  { value: 'playing', label: 'JUGANDO', active: 'text-vault-cyan border-vault-cyan', countActive: 'bg-vault-cyan/10 text-vault-cyan', dot: 'bg-vault-cyan shadow-[0_0_6px_var(--px-cyan)]', stat: 'text-vault-cyan [text-shadow:0_0_8px_rgba(0,229,255,0.35)]' },
  { value: 'completed', label: 'COMPLETADO', active: 'text-vault-green border-vault-green', countActive: 'bg-vault-green/10 text-vault-green', dot: 'bg-vault-green shadow-[0_0_6px_var(--px-green)]', stat: 'text-vault-green [text-shadow:0_0_8px_rgba(105,255,71,0.35)]' },
  { value: 'paused', label: 'PAUSADO', active: 'text-vault-yellow border-vault-yellow', countActive: 'bg-vault-yellow/10 text-vault-yellow', dot: 'bg-vault-yellow shadow-[0_0_6px_var(--px-yellow)]', stat: 'text-vault-yellow [text-shadow:0_0_8px_rgba(255,235,59,0.35)]' },
  { value: 'planned', label: 'PENDIENTE', active: 'text-vault-primary border-vault-primary', countActive: 'bg-vault-primary/10 text-vault-primary', dot: 'bg-vault-primary shadow-[0_0_6px_var(--px-primary)]', stat: 'text-vault-primary [text-shadow:0_0_8px_rgba(224,64,251,0.35)]' },
  { value: 'dropped', label: 'ABANDONADO', active: 'text-vault-red border-vault-red', countActive: 'bg-vault-red/10 text-vault-red', dot: 'bg-vault-red shadow-[0_0_6px_var(--px-red)]', stat: 'text-vault-red [text-shadow:0_0_8px_rgba(255,71,87,0.35)]' },
];

const TABS = [
  { value: 'all', label: 'TODOS', active: 'text-vault-text border-vault-text', countActive: 'bg-vault-text/10 text-vault-text', dot: 'bg-vault-text shadow-[0_0_6px_rgba(232,232,240,0.5)]', stat: 'text-vault-text [text-shadow:0_0_8px_rgba(232,232,240,0.25)]' },
  ...STATUS_TABS,
];

const VALID_STATUSES = new Set(STATUS_TABS.map((tab) => tab.value));

function isValidUserScore(value) {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

function safeText(value, fallback = 'Sin información') {
  if (typeof value === 'string' && value.trim() !== '') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function CoverThumb({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-12 h-[68px] sm:w-14 sm:h-20 lg:w-16 lg:h-[88px] border border-vault-border bg-vault-card2 flex items-center justify-center text-vault-muted font-pixel shrink-0" aria-label={alt} role="img">
        <span className="text-[0.55rem] sm:text-[0.65rem]">?</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className="w-12 h-[68px] sm:w-14 sm:h-20 lg:w-16 lg:h-[88px] object-cover border border-vault-border hover:border-vault-primary transition-colors shrink-0"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function MyVault() {
  const [activeStatus, setActiveStatus] = useState('playing');

  const allWithStatus = games.filter((game) => VALID_STATUSES.has(game.status));
  const counts = { playing: 0, completed: 0, paused: 0, planned: 0, dropped: 0 };
  allWithStatus.forEach((game) => {
    counts[game.status] += 1;
  });
  counts.all = allWithStatus.length;
  const filtered = activeStatus === 'all'
    ? allWithStatus
    : allWithStatus.filter((game) => game.status === activeStatus);

  const activeTab = TABS.find((tab) => tab.value === activeStatus) ?? TABS[0];
  const profileName = safeText(userProfile?.username, 'Usuario');

  return (
    <div className="animate-fade max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
      <div className="mb-8 lg:mb-10">
        <p className="text-vault-muted font-mono-custom mb-4 text-[0.72rem] sm:text-xs leading-relaxed max-w-2xl">
          Biblioteca de ejemplo (datos simulados). No hay sesión real ni cambios guardados.
        </p>
        <h1 className="mb-3 font-pixel text-vault-primary glow-primary text-sm sm:text-base lg:text-[1.15rem] tracking-[0.08em] leading-relaxed">
          &gt; MI VAULT
        </h1>
        <div className="text-vault-muted font-mono-custom text-sm sm:text-[0.9rem] leading-relaxed">
          {profileName} · {allWithStatus.length} juegos en total
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px border border-vault-border mb-8 overflow-hidden">
        {TABS.map((tab) => (
          <div key={tab.value} className="bg-vault-card px-3 py-4 sm:px-4 sm:py-5 text-center min-w-0">
            <div className={`font-bold font-mono-custom text-2xl sm:text-[1.75rem] lg:text-[1.9rem] leading-none ${tab.stat}`}>
              {counts[tab.value] ?? 0}
            </div>
            <div className="text-vault-muted font-pixel mt-2 text-[0.52rem] sm:text-[0.62rem] tracking-[0.06em] leading-snug break-words">
              {tab.label}
            </div>
          </div>
        ))}
      </div>

      <div className="flex border-b border-vault-border mb-8 overflow-x-auto" role="group" aria-label="Filtros de biblioteca">
        {TABS.map((tab) => {
          const active = activeStatus === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveStatus(tab.value)}
              className={`flex items-center gap-2.5 px-4 sm:px-5 py-3.5 text-[0.72rem] sm:text-[0.82rem] lg:text-sm shrink-0 border-b-2 -mb-px transition-all duration-150 font-mono-custom bg-transparent tracking-[0.06em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary ${
                active ? tab.active : 'text-vault-muted border-transparent'
              }`}
            >
              <span className={`w-2 h-2 ${tab.dot} shrink-0`} aria-hidden="true" />
              {tab.label}
              <span className={`px-1.5 py-0.5 text-[0.62rem] sm:text-[0.7rem] leading-none ${active ? tab.countActive : 'bg-vault-card2 text-vault-muted'}`}>
                {counts[tab.value] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-20 sm:py-24 border border-vault-border bg-vault-card px-4">
          <div className="text-5xl sm:text-6xl mb-5 text-vault-muted" aria-hidden="true">:/</div>
          <div className="font-pixel text-vault-muted text-[0.72rem] sm:text-sm tracking-[0.08em] leading-[2.1]">
            LISTA VACÍA<br />
            <span className="text-[0.58rem] sm:text-[0.68rem]">EXPLORA JUEGOS PARA AÑADIR</span>
          </div>
          <Link
            to="/games"
            className="inline-flex mt-8 px-6 py-3 text-[0.72rem] sm:text-sm border border-vault-primary text-vault-primary hover:bg-vault-primary hover:text-vault-bg transition-all font-mono-custom tracking-[0.04em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
          >
            &gt; EXPLORAR JUEGOS
          </Link>
        </div>
      ) : (
        <div className="border border-vault-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse bg-vault-card">
              <colgroup>
                <col className="w-[56px]" />
                <col className="w-[96px]" />
                <col className="min-w-[260px]" />
                <col className="w-[190px]" />
                <col className="w-[120px]" />
                <col className="w-[130px]" />
                <col className="w-[120px]" />
              </colgroup>
              <thead>
                <tr className="border-b border-vault-border bg-vault-card2">
                  {['#', 'IMG', 'TÍTULO', 'PLATAFORMA', 'MI SCORE', 'FECHA', 'ACCIÓN'].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 sm:px-5 py-3 text-left align-middle text-vault-muted font-mono-custom font-normal text-[0.68rem] sm:text-xs tracking-[0.08em]"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((game, index) => {
                  const platforms = Array.isArray(game.platform) ? game.platform : [];
                  const title = safeText(game.title, 'Juego sin título');
                  const userScore = isValidUserScore(game.userScore) ? game.userScore : null;
                  return (
                    <tr
                      key={game.id}
                      className="border-b border-vault-border last:border-b-0 hover:bg-vault-card2/50 transition-colors"
                    >
                      <td className="px-4 sm:px-5 py-4 align-middle text-vault-muted font-mono-custom text-sm">
                        {index + 1}
                      </td>
                      <td className="px-4 sm:px-5 py-4 align-middle">
                        <Link
                          to={`/games/${game.id}`}
                          className="block w-12 sm:w-14 lg:w-16 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                          aria-label={`Ver detalle de ${title}`}
                        >
                          <CoverThumb src={game.cover} alt={`Portada de ${title}`} />
                        </Link>
                      </td>
                      <td className="px-4 sm:px-5 py-4 align-middle min-w-0">
                        <Link
                          to={`/games/${game.id}`}
                          className="font-semibold text-base sm:text-[1.05rem] lg:text-lg text-vault-text hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary block leading-snug"
                        >
                          {title}
                        </Link>
                        <div className="text-vault-muted font-mono-custom mt-1.5 text-xs sm:text-[0.8rem] leading-relaxed">
                          {safeText(game.year, 'Año N/D')} · {safeText(game.developer)}
                        </div>
                      </td>
                      <td className="px-4 sm:px-5 py-4 align-middle">
                        <div className="flex flex-wrap gap-1.5 pr-2">
                          {platforms.slice(0, 2).map((platform) => (
                            <span key={platform} className="text-[0.68rem] sm:text-xs px-2 py-1 border border-vault-border text-vault-muted font-mono-custom leading-none">
                              {platform}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 sm:px-5 py-4 align-middle">
                        {userScore !== null ? (
                          <div className="flex items-center gap-2">
                            <ScoreBadge score={userScore} size="md" />
                            <span className="sr-only">Puntuación personal</span>
                          </div>
                        ) : (
                          <span className="text-vault-muted font-mono-custom text-sm sm:text-base" aria-label="Sin puntuación personal">—</span>
                        )}
                      </td>
                      <td className="px-4 sm:px-5 py-4 align-middle text-vault-muted font-mono-custom text-xs sm:text-[0.82rem]">
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">Fecha no disponible</span>
                      </td>
                      <td className="px-4 sm:px-5 py-4 align-middle">
                        <button
                          type="button"
                          disabled
                          title="Edición no disponible en esta demo visual"
                          className="text-[0.68rem] sm:text-xs px-3 py-2 border border-vault-border text-vault-muted/60 cursor-not-allowed font-mono-custom tracking-[0.04em]"
                          aria-label={`Editar ${title} (no disponible en demo)`}
                        >
                          EDITAR
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 sm:px-5 py-3 border-t border-vault-border bg-vault-card">
            <p className="text-vault-muted font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed">
              Mostrando {filtered.length} de {allWithStatus.length} juegos en biblioteca · categoría: {activeTab.label}.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyVault;
