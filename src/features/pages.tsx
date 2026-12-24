import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { NEW_ATTACK_DRAFT_ID, attackRepo, draftRepo } from '../data/repositories';
import { getPeakIntensity } from '../domain/attack';
import type { Attack } from '../domain/types';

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
  const [hasDraft, setHasDraft] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [attacks, draft] = await Promise.all([
        attackRepo.list(),
        draftRepo.get(NEW_ATTACK_DRAFT_ID),
      ]);
      if (!cancelled) {
        setRecentAttacks(attacks.slice(0, 3));
        setHasDraft(Boolean(draft));
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Bonjour</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Vos données restent uniquement sur cet appareil. Accalmie fonctionne hors ligne, sans
          compte et sans traceur.
        </p>

        <Link
          to="/crise/nouvelle"
          className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
        >
          {hasDraft ? 'Reprendre le brouillon de crise' : 'J’ai mal — noter en 15 secondes'}
        </Link>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            to="/journal"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]/60"
          >
            Journal du jour
          </Link>
          <Link
            to="/medicaments"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]/60"
          >
            Médicaments & prises
          </Link>
        </div>
      </section>

      {recentAttacks.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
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
                  className="flex min-h-12 items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2.5 text-sm hover:border-[var(--accent)]/60"
                >
                  <span className="text-[var(--text-primary)]">
                    {formatShortDate(attack.startAt)}
                  </span>
                  <span className="font-semibold text-[var(--accent)]">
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

export function AnalyticsPage() {
  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <h1 className="text-xl font-semibold text-[var(--text-primary)]">Analyses</h1>
      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        Les statistiques, graphiques et repères ICHD-3 seront ajoutés en Phase 3.
      </p>
    </section>
  );
}
