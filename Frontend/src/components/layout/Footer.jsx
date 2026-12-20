import { Link } from "react-router";
import { useAuth } from "../../hooks/useAuth";

const EXPLORE_LINKS = [
  { label: "Inicio", to: "/home" },
  { label: "Catálogo de videojuegos", to: "/games" },
  { label: "Sobre MyGameVault", to: "/" },
];

const GUEST_LINKS = [
  { label: "Iniciar sesión", to: "/login" },
  { label: "Crear cuenta", to: "/register" },
];

const AUTH_LINKS = [
  { label: "Mis listas", to: "/vault" },
  { label: "Mi perfil", to: "/profile" },
];

const linkClassName =
  "inline-flex w-fit items-center py-1 font-mono-custom text-xs leading-relaxed text-vault-muted transition-colors hover:text-vault-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary";

const externalLinkClassName =
  "inline-flex w-fit items-center gap-2 py-1 font-mono-custom text-xs leading-relaxed text-vault-muted transition-colors hover:text-vault-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary";

function FooterColumnTitle({ children }) {
  return (
    <h2 className="font-pixel text-[0.58rem] leading-[1.9] tracking-[0.08em] text-vault-primary">
      {children}
    </h2>
  );
}

function FooterLinkList({ ariaLabel, items }) {
  return (
    <nav aria-label={ariaLabel}>
      <ul className="mt-4 flex flex-col gap-2">
        {items.map((item) => (
          <li key={`${item.to}-${item.label}`}>
            <Link to={item.to} className={linkClassName}>
              <span aria-hidden="true" className="mr-2 text-vault-primary/70">&gt;</span>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Footer() {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-vault-border bg-vault-card/40">
      <div className="h-px bg-gradient-to-r from-transparent via-vault-primary/60 to-vault-cyan/45" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 xl:grid-cols-4 xl:gap-8">
          <div className="min-w-0">
            <Link
              to="/"
              className="inline-flex w-fit items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              aria-label="Ir al inicio de MyGameVault"
            >
              <span className="text-vault-primary text-base font-mono-custom" aria-hidden="true">&gt;_</span>
              <span className="glow-primary font-pixel text-vault-primary tracking-widest text-[10px] sm:text-xs">
                MYGAMEVAULT
              </span>
            </Link>
            <p className="mt-4 max-w-xs font-mono-custom text-sm leading-relaxed text-vault-text">
              Tu colección. Tu historia. Tu mundo gamer.
            </p>
            <p className="mt-3 max-w-sm font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
              Descubre, organiza y valora tus videojuegos favoritos en un solo lugar.
            </p>
          </div>

          <div className="min-w-0">
            <FooterColumnTitle>EXPLORAR</FooterColumnTitle>
            <FooterLinkList ariaLabel="Enlaces de exploración" items={EXPLORE_LINKS} />
          </div>

          <div className="min-w-0">
            <FooterColumnTitle>TU CUENTA</FooterColumnTitle>
            {isAuthLoading ? (
              <p className="mt-4 font-mono-custom text-xs leading-relaxed text-vault-muted" aria-live="polite">
                Comprobando sesión...
              </p>
            ) : (
              <FooterLinkList
                ariaLabel={isAuthenticated ? "Enlaces de tu cuenta" : "Enlaces de acceso"}
                items={isAuthenticated ? AUTH_LINKS : GUEST_LINKS}
              />
            )}
          </div>

          <div className="min-w-0">
            <FooterColumnTitle>PROYECTO</FooterColumnTitle>
            <p className="mt-4 max-w-xs font-mono-custom text-xs leading-relaxed text-vault-muted sm:text-[0.82rem]">
              Desarrollado por el equipo MyGameVault
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <a
                href="https://github.com/xLufero99/MyGameVault"
                target="_blank"
                rel="noreferrer noopener"
                className={externalLinkClassName}
              >
                <span aria-hidden="true" className="text-vault-primary/70">&gt;</span>
                <span>Repositorio en GitHub</span>
                <span className="sr-only">(se abre en una pestaña nueva)</span>
              </a>
              <a
                href="https://rawg.io/"
                target="_blank"
                rel="noreferrer noopener"
                className={externalLinkClassName}
              >
                <span aria-hidden="true" className="text-vault-primary/70">&gt;</span>
                <span>Datos de videojuegos por RAWG</span>
                <span className="sr-only">(se abre en una pestaña nueva)</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-vault-border/80 pt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">
              © {year} MyGameVault
            </p>
            <p className="font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted/90 sm:text-xs">
              <span className="text-vault-cyan" aria-hidden="true">{"//"}</span>{" "}
              Hecho por co-CEO Dilan y co-CEO Lufero
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
