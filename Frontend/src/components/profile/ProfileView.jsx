import Avatar from "./Avatar";
import ProfileLibraryPreview from "./ProfileLibraryPreview";

const STAT_ITEMS = [
  { key: "library_count", label: "EN BIBLIOTECA", color: "text-vault-cyan", glow: "[text-shadow:0_0_10px_rgba(0,229,255,0.35)]" },
  { key: "completed_count", label: "COMPLETADOS", color: "text-vault-green", glow: "[text-shadow:0_0_10px_rgba(105,255,71,0.35)]" },
  { key: "favorite_count", label: "FAVORITOS", color: "text-vault-yellow", glow: "[text-shadow:0_0_10px_rgba(255,235,59,0.35)]" },
  { key: "ratings_count", label: "VALORACIONES", color: "text-vault-primary", glow: "[text-shadow:0_0_10px_rgba(224,64,251,0.35)]" },
  { key: "reviews_count", label: "RESEÑAS", color: "text-vault-text", glow: "[text-shadow:0_0_10px_rgba(232,232,240,0.2)]" },
];

function formatMemberSince(value) {
  if (typeof value !== "string" || !value.trim()) return "fecha no disponible";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "fecha no disponible";
  try {
    return date.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "fecha no disponible";
  }
}

function formatCount(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("es-ES")
    : "—";
}

function FavoriteGenrePanel({ isOwner, statsStatus, stats, compact = false }) {
  const showLoading = statsStatus === "loading" || statsStatus === "idle";
  const showError = statsStatus === "error" || statsStatus === "restricted";
  const genre = stats && typeof stats.favorite_genre === "string" && stats.favorite_genre.trim()
    ? stats.favorite_genre.trim()
    : "";

  return (
    <section
      aria-labelledby={compact ? "profile-favorite-genre-compact" : "profile-favorite-genre"}
      className={`border border-vault-border bg-vault-card/90 ${compact ? "p-3 sm:p-4" : "p-4 sm:p-5"}`}
    >
      <p className="mb-2 font-mono-custom text-[0.66rem] tracking-[0.08em] text-vault-cyan sm:text-[0.72rem]">
        GÉNERO FAVORITO
      </p>
      {showLoading && (
        <p role="status" aria-live="polite" className="font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-sm">
          Cargando...
        </p>
      )}
      {showError && (
        <p role="alert" className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-sm">
          No disponible ahora.
        </p>
      )}
      {statsStatus === "success" && stats && genre && (
        <p className={`break-words font-mono-custom font-bold leading-snug text-vault-cyan [overflow-wrap:anywhere] ${compact ? "text-base sm:text-lg" : "text-lg sm:text-xl"}`}>
          {genre}
        </p>
      )}
      {statsStatus === "success" && stats && !genre && (
        <p className="font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-sm">
          {isOwner ? "Añade juegos a tu biblioteca para descubrirlo." : "Todavía no hay un género favorito."}
        </p>
      )}
      {statsStatus === "success" && !stats && (
        <p role="alert" className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-sm">
          No disponible ahora.
        </p>
      )}
    </section>
  );
}

export default function ProfileView({
  profile,
  isOwner = false,
  statsStatus = "loading",
  stats = null,
  statsError = "",
  onRetryStats,
  onEdit,
  notice = "",
}) {
  if (!profile) return null;

  const username = typeof profile.username === "string" && profile.username.trim()
    ? profile.username.trim()
    : "Usuario";
  const visibility = profile.profile_visibility === "private" ? "private" : "public";
  const isPrivateVisitor = !isOwner && visibility === "private";
  const hasBio = typeof profile.bio === "string" && profile.bio.trim() !== "";
  const showStatsLoading = statsStatus === "loading" || statsStatus === "idle";

  return (
    <div className="animate-fade">
      <section className="relative overflow-hidden border-b border-vault-border">
        <div className="absolute inset-0 bg-vault-card2" aria-hidden="true" />
        <div
          className="absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(ellipse at 20% 0%, rgba(224,64,251,0.2), transparent 55%), radial-gradient(ellipse at 85% 30%, rgba(0,229,255,0.12), transparent 45%), linear-gradient(180deg, rgba(18,18,30,0.2) 0%, #0a0a0f 100%)",
          }}
        />
        <div className="scanlines absolute inset-0 opacity-30" aria-hidden="true" />

        <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-10 sm:px-6 sm:pb-8 sm:pt-14 lg:px-8 lg:pt-16">
          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-6 border border-vault-green/50 bg-vault-green/10 px-4 py-3 font-mono-custom text-xs leading-relaxed text-vault-green sm:text-[0.82rem]"
            >
              {notice}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
              <Avatar src={profile.avatar_url} username={username} />

              <div className="min-w-0 flex-1 pb-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="min-w-0 break-words font-mono-custom text-2xl font-bold leading-tight text-vault-text [overflow-wrap:anywhere] sm:text-3xl lg:text-[2rem]">
                    {username}
                  </h1>
                  <span
                    className={`shrink-0 border px-2.5 py-1 font-pixel text-[0.58rem] tracking-[0.06em] sm:text-[0.68rem] ${
                      visibility === "private"
                        ? "border-vault-yellow bg-vault-yellow/10 text-vault-yellow"
                        : "border-vault-cyan bg-vault-cyan/10 text-vault-cyan"
                    }`}
                  >
                    {visibility === "private" ? "PERFIL PRIVADO" : "PERFIL PÚBLICO"}
                  </span>
                </div>

                <p className="mt-3 break-words font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.8rem]">
                  Miembro desde {formatMemberSince(profile.created_at)}
                </p>

                {isPrivateVisitor && (
                  <p className="mt-3 max-w-2xl font-mono-custom text-sm leading-relaxed text-vault-muted">
                    Este perfil es privado. Solo se muestra la información básica.
                  </p>
                )}
                {!isPrivateVisitor && hasBio && (
                  <p className="mt-4 max-w-3xl whitespace-pre-wrap break-words font-mono-custom text-sm leading-relaxed text-vault-text/90 [overflow-wrap:anywhere] sm:text-[0.92rem]">
                    {profile.bio}
                  </p>
                )}
                {!isPrivateVisitor && !hasBio && (
                  <p className="mt-4 font-mono-custom text-sm text-vault-muted">
                    {isOwner ? "Aún no has añadido una biografía." : "Sin biografía todavía."}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:items-end">
              {!isPrivateVisitor && (
                <div className="w-full lg:max-w-[280px]">
                  <FavoriteGenrePanel isOwner={isOwner} statsStatus={statsStatus} stats={stats} compact />
                </div>
              )}
              {isOwner && typeof onEdit === "function" && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="w-full border border-vault-primary px-4 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-primary transition-all hover:bg-vault-primary hover:text-vault-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary sm:w-auto sm:text-[0.82rem] lg:w-full"
                >
                  EDITAR PERFIL
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {!isPrivateVisitor && (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <section aria-labelledby="profile-stats" className="mb-8 sm:mb-10">
            <h2 id="profile-stats" className="sr-only">Estadísticas del perfil</h2>
            <p className="mb-3 font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">
              {isOwner
                ? "Estadísticas reales de tu actividad en MyGameVault."
                : "Estadísticas públicas de actividad en MyGameVault."}
            </p>

            {showStatsLoading && (
              <div role="status" aria-live="polite" className="border border-vault-border bg-vault-card p-5 text-center">
                <p className="font-pixel text-[0.6rem] tracking-[0.08em] text-vault-cyan sm:text-[0.7rem]">CARGANDO ESTADÍSTICAS...</p>
                <p className="mt-3 font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
                  Consultando la actividad en el servidor.
                </p>
              </div>
            )}

            {statsStatus === "error" && (
              <div role="alert" className="border border-vault-red/50 bg-vault-red/10 p-4 sm:p-5">
                <p className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.82rem]">
                  {statsError || "No se pudieron cargar las estadísticas."}
                </p>
                {typeof onRetryStats === "function" && (
                  <button
                    type="button"
                    onClick={onRetryStats}
                    className="mt-4 border border-vault-red/60 px-3 py-2 font-mono-custom text-[0.68rem] tracking-[0.06em] text-vault-red transition-colors hover:bg-vault-red/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-red"
                  >
                    REINTENTAR
                  </button>
                )}
              </div>
            )}

            {statsStatus === "success" && stats && (
              <div className="grid grid-cols-2 gap-px overflow-hidden border border-vault-border sm:grid-cols-3 lg:grid-cols-5">
                {STAT_ITEMS.map((item) => (
                  <div key={item.key} className="min-w-0 bg-vault-card px-3 py-4 text-center sm:px-4 sm:py-5">
                    <div className={`font-mono-custom text-2xl font-bold leading-none ${item.color} ${item.glow} sm:text-[1.75rem] lg:text-[1.9rem]`}>
                      {formatCount(stats[item.key])}
                    </div>
                    <div className="mt-2 break-words font-pixel text-[0.58rem] leading-snug tracking-[0.06em] text-vault-muted sm:text-[0.68rem]">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {statsStatus === "success" && !stats && (
              <div role="alert" className="border border-vault-red/50 bg-vault-red/10 p-4 sm:p-5">
                <p className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.82rem]">
                  No se pudieron cargar las estadísticas.
                </p>
              </div>
            )}
          </section>

          <ProfileLibraryPreview profileUserId={profile?.id || null} isOwner={isOwner} />

        </div>
      )}
    </div>
  );
}
