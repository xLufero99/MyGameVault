import { useEffect, useState } from "react";
import { NavLink, Link } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import Avatar from "../profile/Avatar";
import MusicWidget from './MusicWidget';

const GUEST_NAV_ITEMS = [
  { label: 'INICIO', path: '/home' },
  { label: 'EXPLORAR', path: '/games' },
];

const AUTH_NAV_ITEMS = [
  { label: 'INICIO', path: '/home' },
  { label: 'EXPLORAR', path: '/games' },
  { label: 'MIS LISTAS', path: '/vault' },
  { label: 'MI PERFIL', path: '/profile' },
];

export default function Navbar({ isLoggedIn, isAuthLoading, onLogout }) {
  const { user } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);
  const toggleMenu = () => setIsMenuOpen((open) => !open);

  function handleLogout() {
    closeMenu();
    try {
      const result = onLogout?.();
      if (result && typeof result.catch === "function") result.catch(() => {});
    } catch {
      return;
    }
  }

  const username = typeof user?.username === "string" && user.username.trim() ? user.username : "";
  const displayUsername = username.length > 30 ? `${username.slice(0, 30)}...` : username;
  const avatarUrl = typeof user?.avatar_url === "string" && user.avatar_url.trim() ? user.avatar_url : "";
  const navItems = isLoggedIn ? AUTH_NAV_ITEMS : GUEST_NAV_ITEMS;
  const visibleNavItems = isAuthLoading ? [] : navItems;

  const navLinkClass = ({ isActive }) =>
    `px-3 py-1.5 text-xs font-medium transition-all duration-150 border border-transparent font-mono-custom tracking-wider flex items-center
    ${isActive ? 'text-vault-primary' : 'text-vault-muted hover:text-vault-text'}
    focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary`;

  const mobileNavLinkClass = ({ isActive }) =>
    `px-3 py-2 text-xs font-medium transition-all duration-150 border border-transparent font-mono-custom tracking-wider flex items-center
    ${isActive ? 'text-vault-primary' : 'text-vault-muted hover:text-vault-text'}
    focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary`;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-vault-bg/95 backdrop-blur-sm border-b border-vault-border">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4 md:gap-6">
        
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2 shrink-0 min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
          onClick={closeMenu}
        >
          <span className="text-vault-primary text-base font-mono-custom" aria-hidden="true">&gt;_</span>
          <span className="glow-primary font-pixel text-vault-primary tracking-widest text-[10px] sm:text-xs truncate">
            MYGAMEVAULT
          </span>
        </Link>

        {/* Nav items (desktop) */}
        <nav className="hidden md:flex items-center gap-1 flex-1" aria-label="Navegación principal">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.path}
              className={navLinkClass}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="mr-1.5" aria-hidden="true">&gt;</span>}
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right side */}
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="mr-12 hidden md:block">
            <MusicWidget />
          </div>
          {isAuthLoading ? (
            <span className="shrink-0 whitespace-nowrap text-[0.65rem] font-mono-custom text-vault-muted sm:text-xs" aria-live="polite">
              COMPROBANDO...
            </span>
          ) : isLoggedIn ? (
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                to="/profile"
                className="flex min-w-0 items-center gap-2 border border-vault-border px-2 sm:px-3 py-1.5 hover:border-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                onClick={closeMenu}
              >
                <Avatar
                  src={avatarUrl}
                  username={username || "?"}
                  size="sm"
                  className="w-6! h-6! border-0! bg-vault-primary! text-vault-bg! text-xs! shadow-none!"
                />
                <span
                  className="hidden min-w-0 max-w-[8rem] truncate text-xs text-vault-text font-mono-custom sm:block lg:max-w-[12rem]"
                  title={username}
                >
                  {displayUsername}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                className="shrink-0 text-xs px-2 py-1.5 border border-vault-border hover:border-vault-red hover:text-vault-red transition-colors font-mono-custom text-vault-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              >
                SALIR
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex shrink-0 translate-y-[4px] items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 border text-[0.68rem] sm:text-xs font-medium transition-all duration-200 hover:shadow-primary border-vault-primary text-vault-primary font-mono-custom tracking-wider focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              onClick={closeMenu}
            >
              LOGIN <span aria-hidden="true" className="hidden sm:inline">&gt;</span>
            </Link>
          )}

          <button
            type="button"
            className="translate-y-[4px] md:translate-y-0 md:hidden inline-flex items-center justify-center w-9 h-9 border border-vault-border text-vault-muted hover:text-vault-text hover:border-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
            aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav"
            onClick={toggleMenu}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="w-5 h-5"
              aria-hidden="true"
            >
              {isMenuOpen ? (
                <path strokeLinecap="square" d="M6 6l12 12M18 6 6 18" />
              ) : (
                <path strokeLinecap="square" d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <nav
        id="mobile-nav"
        className={`md:hidden absolute top-full left-0 right-0 bg-vault-bg/95 backdrop-blur-sm border-b border-vault-border ${isMenuOpen ? 'block' : 'hidden'}`}
        aria-label="Navegación móvil"
      >
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col gap-1">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.path}
              className={mobileNavLinkClass}
              onClick={closeMenu}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="mr-1.5" aria-hidden="true">&gt;</span>}
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Accent line */}
      <div className="h-px bg-gradient-to-r from-vault-primary via-vault-cyan to-transparent opacity-40" />
    </header>
  );
}
