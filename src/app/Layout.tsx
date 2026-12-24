import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { settingsRepo } from '../data/repositories';
import {
  AlertIcon,
  CalendarIcon,
  ChartIcon,
  CubeIcon,
  HomeIcon,
  JournalIcon,
  PillIcon,
  PulseIcon,
  ReportIcon,
  SettingsIcon,
} from '../ui/Icons';

interface LayoutProps {
  children: ReactNode;
}

const navItemBase =
  'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium lg:flex-row lg:justify-start lg:gap-3 lg:px-3.5 lg:text-sm';

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const [reducedVisuals, setReducedVisuals] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    void settingsRepo.get().then((s) => {
      if (!cancelled) setReducedVisuals(s.reducedVisuals);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleQuickToggle3D() {
    const next = !reducedVisuals;
    setReducedVisuals(next);
    await settingsRepo.save({ reducedVisuals: next });
    window.dispatchEvent(new CustomEvent<boolean>('accalmie:reduced-visuals', { detail: next }));
  }

  return (
    <div className="min-h-dvh text-[var(--text-primary)] flex flex-col lg:pl-64">
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-3 focus:text-[var(--accent-ink)] focus:font-semibold"
      >
        Aller au contenu principal
      </a>

      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[var(--text-primary)]"
          >
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full bg-[var(--accent)] shadow-[0_0_12px_rgba(167,155,255,0.7)]"
            />
            <span>Accalmie</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={reducedVisuals}
              onClick={handleQuickToggle3D}
              className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                reducedVisuals
                  ? 'border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Activer ou couper les effets 3D"
            >
              <CubeIcon width={16} height={16} />
              <span className="hidden sm:inline">{reducedVisuals ? 'Repos visuel' : '3D active'}</span>
            </button>

            <Link
              to="/urgence"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--emergency)]/60 bg-[var(--emergency-bg)] px-3.5 text-sm font-semibold text-[var(--emergency)] hover:border-[var(--emergency)]"
            >
              <AlertIcon width={18} height={18} />
              <span>Urgence</span>
            </Link>
          </div>
        </div>
      </header>

      <nav
        aria-label="Navigation principale"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md lg:inset-y-0 lg:right-auto lg:w-64 lg:border-t-0 lg:border-r lg:bg-[var(--bg-surface)]/88 lg:p-4 lg:flex lg:flex-col lg:justify-between"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <div className="hidden lg:block lg:px-2 lg:pt-2 lg:pb-6">
          <p className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            Accalmie
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Suivi local · 100 % hors ligne
          </p>
        </div>

        <div className="mx-auto grid max-w-2xl grid-cols-5 items-center gap-1 px-2 pt-2 lg:mx-0 lg:flex lg:flex-1 lg:flex-col lg:items-stretch lg:gap-1.5 lg:p-0">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-transparent'
              }`
            }
          >
            <HomeIcon width={18} height={18} />
            <span>Accueil</span>
          </NavLink>

          <NavLink
            to="/calendrier"
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-transparent'
              }`
            }
          >
            <CalendarIcon width={18} height={18} />
            <span>Calendrier</span>
          </NavLink>

          <NavLink
            to="/crise/nouvelle"
            className={({ isActive }) =>
              `flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-bold lg:order-first lg:mb-3 lg:flex-row lg:justify-center lg:gap-2 lg:px-4 lg:py-3 lg:text-sm ${
                isActive
                  ? 'bg-[var(--accent-hover)] text-[var(--accent-ink)] ring-2 ring-[var(--accent)]'
                  : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] shadow-[0_6px_20px_-6px_rgba(167,155,255,0.55)]'
              }`
            }
          >
            <PulseIcon width={18} height={18} />
            <span>J’ai mal</span>
          </NavLink>

          <NavLink
            to="/analyses"
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-transparent'
              }`
            }
          >
            <ChartIcon width={18} height={18} />
            <span>Analyses</span>
          </NavLink>

          <NavLink
            to="/reglages"
            className={({ isActive }) =>
              `${navItemBase} ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-transparent'
              }`
            }
          >
            <SettingsIcon width={18} height={18} />
            <span>Réglages</span>
          </NavLink>

          <div className="hidden lg:mt-4 lg:block lg:border-t lg:border-[var(--border-subtle)] lg:pt-4 lg:space-y-1">
            <NavLink
              to="/journal"
              className={({ isActive }) =>
                `${navItemBase} ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                }`
              }
            >
              <JournalIcon width={18} height={18} />
              <span>Journal quotidien</span>
            </NavLink>
            <NavLink
              to="/medicaments"
              className={({ isActive }) =>
                `${navItemBase} ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                }`
              }
            >
              <PillIcon width={18} height={18} />
              <span>Médicaments</span>
            </NavLink>
            <NavLink
              to="/rapport"
              className={({ isActive }) =>
                `${navItemBase} ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                }`
              }
            >
              <ReportIcon width={18} height={18} />
              <span>Rapport médecin</span>
            </NavLink>
          </div>
        </div>
      </nav>

      <main
        id="contenu-principal"
        key={location.pathname}
        className="motion-enter mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-32 lg:pb-12"
      >
        {children}
      </main>
    </div>
  );
}
