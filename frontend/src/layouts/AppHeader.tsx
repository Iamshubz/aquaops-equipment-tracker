import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import type { ConnectionState, User } from '../types/equipment';
import { getInitials } from '../utils/format';
import { BrandLogo } from '../components/BrandLogo';
import { ConnectionIndicator } from '../components/ConnectionIndicator';

interface AppHeaderProps {
  user: User;
  connectionState?: ConnectionState;
  onLogout: () => Promise<void>;
}

export function AppHeader({ user, connectionState, onLogout }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const isAdmin = user.role === 'ADMIN';

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const navLinkClass = (active: boolean) =>
    `rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
      active
        ? 'bg-surface-subtle text-ink'
        : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-5 sm:gap-7">
          <Link
            to="/"
            className="flex shrink-0 items-center focus:outline-none focus:ring-2 focus:ring-primary/25 rounded"
          >
            <BrandLogo size="sm" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1"
          >
            <Link
              to="/"
              aria-current={location.pathname === '/' ? 'page' : undefined}
              className={navLinkClass(location.pathname === '/')}
            >
              Equipment
            </Link>
            {isAdmin ? (
              <Link
                to="/users"
                aria-current={
                  location.pathname === '/users' ? 'page' : undefined
                }
                className={navLinkClass(location.pathname === '/users')}
              >
                Users
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {connectionState ? (
            <ConnectionIndicator state={connectionState} />
          ) : null}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={`Account menu for ${user.name}`}
              className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1.5 transition-colors hover:bg-surface-hover focus:outline-none focus:ring-2 focus:ring-accent/40 sm:pr-2"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold text-primary">
                {getInitials(user.name)}
              </span>
              <span className="hidden text-[13px] font-medium text-ink md:inline">
                {user.name}
              </span>
              <ChevronDown
                className="hidden h-3.5 w-3.5 text-ink-muted md:inline"
                aria-hidden="true"
              />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="modal-enter absolute right-0 mt-2 w-60 rounded-xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(16,42,58,0.12)]"
              >
                <div className="border-b border-line px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {user.name}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        isAdmin
                          ? 'bg-primary-tint text-primary'
                          : 'bg-surface-subtle text-ink-muted'
                      }`}
                    >
                      {isAdmin ? 'Admin' : 'Operator'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void onLogout();
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger-bg"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
