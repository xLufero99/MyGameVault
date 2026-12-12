import { useEffect, useState } from "react";
import { NavLink, Link } from "react-router";
import MusicWidget from './MusicWidget';

const NAV_ITEMS = [
  { label: 'INICIO', path: '/' },
  { label: 'EXPLORAR', path: '/games' },
  { label: 'MIS LISTAS', path: '/vault' },
  { label: 'PERFIL', path: '/profile' },
];

export default function Navbar({ isLoggedIn, onLogout }) {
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
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4 md:gap-6">
        
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2 shrink-0 min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
          onClick={closeMenu}
        >
          <span className="text-vault-primary text-base font-mono-custom" aria-hidden="true">▶</span>
          <span className="glow-primary font-pixel text-vault-primary tracking-widest text-[10px] sm:text-xs truncate">
            MYGAMEVAULT
          </span>
        </Link>

        {/* Nav items (desktop) */}
        <nav className="hidden md:flex items-center gap-1 flex-1" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.label}
              to={item.path}
              className={navLinkClass}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="mr-1.5" aria-hidden="true">▶</span>}
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="mr-12">
            <MusicWidget />
          </div>
          {isLoggedIn ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to="/profile"
                className="flex items-center gap-2 border border-vault-border px-2 sm:px-3 py-1.5 hover:border-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                onClick={closeMenu}
              >
                <div className="w-6 h-6 flex items-center justify-center text-xs font-bold bg-vault-primary text-vault-bg font-mono-custom">
                  C
                </div>
                <span className="text-xs hidden sm:block text-vault-text font-mono-custom">
                  CyberSamurai_77
                </span>
              </Link>
              <button
                onClick={() => { closeMenu(); onLogout(); }}
                className="text-xs px-2 py-1.5 border border-vault-border hover:border-vault-red hover:text-vault-red transition-colors font-mono-custom text-vault-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              >
                SALIR
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-2 px-3 sm:px-4 py-1.5 border text-xs font-medium transition-all duration-200 hover:shadow-primary border-vault-primary text-vault-primary font-mono-custom tracking-wider focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              onClick={closeMenu}
            >
              LOGIN <span aria-hidden="true">▶</span>
            </Link>
          )}

          <button
            type="button"
            className="md:hidden inline-flex items-center justify-center w-9 h-9 border border-vault-border text-vault-muted hover:text-vault-text hover:border-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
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
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.label}
              to={item.path}
              className={mobileNavLinkClass}
              onClick={closeMenu}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="mr-1.5" aria-hidden="true">▶</span>}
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
