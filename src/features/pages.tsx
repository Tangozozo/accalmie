import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NEW_ATTACK_DRAFT_ID,
  attackRepo,
  dailyLogRepo,
  draftRepo,
  settingsRepo,
} from '../data/repositories';
import { computeBenchmarks30d } from '../domain/analytics';
import { getPeakIntensity } from '../domain/attack';
import { todayDateKey } from '../domain/calendar';
import type { Attack } from '../domain/types';
import { CubeIcon, JournalIcon, PillIcon, ReportIcon } from '../ui/Icons';

const CalmOrb3D = lazy(() =>
  import('../ui/CalmOrb3D').then((m) => ({ default: m.CalmOrb3D })),
);

function formatShortDate(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function HomePage() {
  const [recentAttacks, setRecentAttacks] = useState<Attack[]>([]);
  const [attackDays30d, setAttackDays30d] = useState<number>(0);
  const [hasTodayLog, setHasTodayLog] = useState<boolean>(false);
  const [hasDraft, setHasDraft] = useState<boolean>(false);
  const [reducedVisuals, setReducedVisuals] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const today = todayDateKey();
      const [attacks, draft, todayLog, settings] = await Promise.all([
        attackRepo.list(),
        draftRepo.get(NEW_ATTACK_DRAFT_ID),
        dailyLogRepo.getByDate(today),
        settingsRepo.get(),
      ]);
      if (!cancelled) {
        setRecentAttacks(attacks.slice(0, 3));
        const bench = computeBenchmarks30d({
          attacks,
          intakes: [],
          medications: [],
          referenceDateKey: today,
        });
        setAttackDays30d(bench.attackDays.count);
        setHasTodayLog(Boolean(todayLog));
        setHasDraft(Boolean(draft));
        setReducedVisuals(settings.reducedVisuals);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const calmDays30d = Math.max(0, 30 - attackDays30d);
  const calmRatio = calmDays30d / 30;

  return (
    <div className="space-y-4">
      <section className="surface-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3 text-center sm:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
              <CubeIcon width={14} height={14} />
              <span>100 % local · hors ligne</span>
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Bonjour
            </h1>
            <p className="max-w-md text-sm text-[var(--text-secondary)]">
              Vos notes restent uniquement sur cet appareil, sans compte ni traceur. Notez une crise
              en quelques secondes, puis pointez la zone en 3D quand vous êtes prêt.
            </p>
          </div>

          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="h-32 w-32 shrink-0 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)]"
              />
            }
          >
            <CalmOrb3D disabled={reducedVisuals} calmRatio={calmRatio} />
          </Suspense>
        </div>

        <div className="mt-5">
          <Link
            to="/crise/nouvelle"
            className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] shadow-[0_8px_24px_-8px_rgba(167,155,255,0.65)] hover:bg-[var(--accent-hover)]"
          >
            {hasDraft ? 'Reprendre le brouillon de crise' : 'J’ai mal — noter en 15 secondes'}
          </Link>
        </div>
      </section>

      <section
        aria-label="Aperçu sur 30 jours"
        className="grid grid-cols-3 gap-2.5 sm:gap-3"
      >
        <div className="surface-card rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Jours calmes (30 j)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent)]">{calmDays30d}</p>
        </div>
        <div className="surface-card rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Jours avec crise</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {attackDays30d}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Journal du jour</p>
          <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
            {hasTodayLog ? 'Renseigné' : 'À noter'}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Link
          to="/journal"
          className="surface-card flex min-h-14 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <JournalIcon width={18} height={18} />
          </span>
          <span>Journal du jour</span>
        </Link>

        <Link
          to="/medicaments"
          className="surface-card flex min-h-14 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <PillIcon width={18} height={18} />
          </span>
          <span>Médicaments</span>
        </Link>

        <Link
          to="/rapport"
          className="surface-card flex min-h-14 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <ReportIcon width={18} height={18} />
          </span>
          <span>Rapport médecin</span>
        </Link>
      </section>

      {recentAttacks.length > 0 && (
        <section className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Dernières crises
            </h2>
            <Link
              to="/calendrier"
              className="inline-flex min-h-12 items-center text-xs font-semibold text-[var(--accent)] underline"
            >
              Tout voir
            </Link>
          </div>
          <ul className="space-y-2">
            {recentAttacks.map((attack) => (
              <li key={attack.id}>
                <Link
                  to={`/crise/${attack.id}`}
                  className="flex min-h-12 items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/80 px-3.5 py-2.5 text-sm hover:border-[var(--border-strong)]"
                >
                  <span className="text-[var(--text-primary)]">
                    {formatShortDate(attack.startAt)}
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--accent)]">
                    {getPeakIntensity(attack)}/10
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-[var(--text-secondary)]">
        Accalmie suit et résume vos notes. L’application ne pose pas de diagnostic et ne recommande
        aucun traitement ni aucune dose.
      </p>
    </div>
  );
}
