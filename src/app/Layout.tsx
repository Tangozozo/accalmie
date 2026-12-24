import type { ReactNode } from 'react';
import { NavLink, Link } from 'react-router-dom';

interface LayoutProps {
  children: ReactNode;
}

const navItemBase =
  'flex min-h-12 flex-col items-center justify-center rounded-xl px-2 py-1.5 text-xs font-medium';

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-dvh bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col">
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-3 focus:text-[var(--accent-ink)] focus:font-semibold"
      >
        Aller au contenu principal
      </a>

      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Accalmie
          </Link>
          <Link
            to="/urgence"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--emergency)]/60 bg-[var(--emergency-bg)] px-3.5 text-sm font-semibold text-[var(--emergency)] hover:border-[var(--emergency)]"
          >
            <span aria-hidden="true">!</span>
            <span>Urgence</span>
          </Link>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-28">
        {children}
      </main>

      <nav
        aria-label="Navigation principale"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 items-center gap-1 px-2 py-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--bg-elevated)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            <span>Accueil</span>
          </NavLink>

          <NavLink
            to="/calendrier"
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--bg-elevated)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            <span>Calendrier</span>
          </NavLink>

          <NavLink
            to="/crise/nouvelle"
            className={({ isActive }) =>
              `flex min-h-12 flex-col items-center justify-center rounded-2xl px-2 py-2 text-xs font-bold ${
                isActive
                  ? 'bg-[var(--accent-hover)] text-[var(--accent-ink)] ring-2 ring-[var(--accent)]'
                  : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
              }`
            }
          >
            <span>J’ai mal</span>
          </NavLink>

          <NavLink
            to="/analyses"
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--bg-elevated)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            <span>Analyses</span>
          </NavLink>

          <NavLink
            to="/reglages"
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--bg-elevated)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            <span>Réglages</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
