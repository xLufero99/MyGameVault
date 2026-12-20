import { Link } from "react-router";
import landingHero from "../../assets/landing/logo_landing.webp";
import { useAuth } from "../../hooks/useAuth";

const FEATURES = [
  {
    title: "DESCUBRE",
    text: "Explora fichas de juegos y encuentra tu próxima partida desde el catálogo.",
  },
  {
    title: "ORGANIZA",
    text: "Lleva tus listas y seguimiento en un solo lugar cuando inicies sesión.",
  },
  {
    title: "RETOMA",
    text: "Vuelve a tu espacio personal y continúa donde lo dejaste.",
  },
];

function PixelArrow() {
  return <span aria-hidden="true" className="ml-2">&gt;</span>;
}

export default function Landing() {
  const { isAuthenticated, isAuthLoading, user } = useAuth();
  const username = typeof user?.username === "string" ? user.username.trim() : "";

  return (
    <div className="animate-fade">
      <section className="relative overflow-hidden border-b border-vault-border">
        <div
          className="absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(ellipse at top, rgba(224,64,251,0.18), transparent 55%), radial-gradient(ellipse at 80% 30%, rgba(0,229,255,0.12), transparent 40%), linear-gradient(180deg, #0a0a0f 0%, #12121e 100%)",
          }}
        />
        <div className="scanlines absolute inset-0 opacity-40" aria-hidden="true" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:py-20 md:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,520px)] lg:gap-14">
            <div className="min-w-0">
              <p className="mb-4 font-mono-custom text-[0.68rem] tracking-[0.16em] text-vault-cyan sm:text-xs">
                &gt; SYSTEM READY // TU BIBLIOTECA GAMER
              </p>
              <h1
                className="max-w-4xl font-pixel text-vault-primary glow-primary"
                style={{ fontSize: "clamp(1.5rem, 4.8vw, 3.2rem)", lineHeight: 1.35, letterSpacing: "0.04em" }}
              >
                MYGAMEVAULT
              </h1>
              <p className="mt-6 max-w-2xl font-mono-custom text-sm leading-relaxed text-vault-muted sm:text-base">
                Descubre videojuegos, guarda tu progreso y construye tu colección personal con una estética retro arcade.
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-3">
                <Link
                  to="/games"
                  className="inline-flex items-center border border-vault-primary bg-vault-primary px-5 py-3 font-mono-custom text-[0.72rem] tracking-[0.08em] text-vault-bg transition-all duration-200 hover:shadow-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                >
                  EXPLORAR CATÁLOGO
                  <PixelArrow />
                </Link>

                {!isAuthLoading && !isAuthenticated && (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex items-center border border-vault-cyan px-5 py-3 font-mono-custom text-[0.72rem] tracking-[0.08em] text-vault-cyan transition-all duration-200 hover:bg-vault-cyan/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    >
                      CREAR CUENTA
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex items-center px-2 py-3 font-mono-custom text-[0.72rem] tracking-[0.08em] text-vault-muted transition-colors hover:text-vault-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    >
                      INICIAR SESIÓN
                    </Link>
                  </>
                )}

                {!isAuthLoading && isAuthenticated && (
                  <Link
                    to="/vault"
                    className="inline-flex items-center border border-vault-cyan px-5 py-3 font-mono-custom text-[0.72rem] tracking-[0.08em] text-vault-cyan transition-all duration-200 hover:bg-vault-cyan/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                  >
                    IR A MIS LISTAS
                    <PixelArrow />
                  </Link>
                )}
              </div>

              {!isAuthLoading && isAuthenticated && (
                <p className="mt-5 font-mono-custom text-xs text-vault-muted">
                  {username ? `Sesión activa como ${username}.` : "Sesión activa."} Puedes explorar el catálogo o volver a tus listas.
                </p>
              )}
            </div>

            <div className="relative flex justify-center lg:justify-end">
              <div
                className="pointer-events-none absolute h-64 w-80 rounded-full bg-vault-primary/20 blur-3xl sm:h-80 sm:w-[28rem]"
                aria-hidden="true"
              />
              <img
                src={landingHero}
                alt="Cofre de tesoros pixel art abierto con accesorios de videojuegos"
                width="1152"
                height="864"
                className="relative h-auto w-full max-w-[340px] object-contain drop-shadow-[0_0_28px_rgba(224,64,251,0.35)] sm:max-w-[440px] lg:max-w-[520px]"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
        <div className="mb-8 flex items-center gap-3">
          <div className="h-px flex-1 bg-vault-border" aria-hidden="true" />
          <h2 className="font-pixel text-[0.62rem] tracking-[0.1em] text-vault-primary sm:text-[0.72rem]">
            <span className="text-vault-cyan" aria-hidden="true">&gt;</span>{" "}
            TU SIGUIENTE PARTIDA EMPIEZA AQUÍ
          </h2>
          <div className="h-px flex-1 bg-vault-border" aria-hidden="true" />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="border border-vault-border bg-vault-card p-5 transition-colors hover:border-vault-primary/60"
            >
              <p className="font-pixel text-[0.58rem] tracking-[0.08em] text-vault-cyan" style={{ lineHeight: 1.8 }}>
                {feature.title}
              </p>
              <p className="mt-4 font-mono-custom text-sm leading-relaxed text-vault-muted">{feature.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-10 border border-vault-border bg-vault-card/60 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-pixel text-[0.55rem] tracking-[0.08em] text-vault-primary" style={{ lineHeight: 1.8 }}>
                LISTO PARA ENTRAR
              </p>
              <p className="mt-2 font-mono-custom text-sm text-vault-muted">
                Explora el catálogo público o entra para gestionar tu vault personal.
              </p>
            </div>
            <Link
              to={isAuthenticated ? "/home" : "/games"}
              className="inline-flex items-center justify-center border border-vault-border px-4 py-3 font-mono-custom text-[0.68rem] tracking-[0.08em] text-vault-text transition-colors hover:border-vault-primary hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            >
              {isAuthenticated ? "IR AL INICIO" : "VER JUEGOS"}
              <PixelArrow />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
