import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { attackRepo } from '../../data/repositories';
import {
  countPresentSymptoms,
  formatDurationFr,
  getAttackDurationMinutes,
  getPeakIntensity,
} from '../../domain/attack';
import type { Attack } from '../../domain/types';

function formatAttackDate(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return isoUtc;
  }
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

interface LocationState {
  feedback?: string;
}

export function HistoryPage() {
  const location = useLocation();
  const initialFeedback = (location.state as LocationState | null)?.feedback ?? '';

  const [attacks, setAttacks] = useState<Attack[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<string>(initialFeedback);
  const [lastDeleted, setLastDeleted] = useState<Attack | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const rows = await attackRepo.list();
      if (!cancelled) {
        setAttacks(rows);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(id: string) {
    const removed = await attackRepo.remove(id);
    if (!removed) return;
    setLastDeleted(removed);
    setFeedback('Crise supprimée.');
    setAttacks((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleUndo() {
    if (!lastDeleted) return;
    await attackRepo.restore(lastDeleted);
    const rows = await attackRepo.list();
    setAttacks(rows);
    setLastDeleted(null);
    setFeedback('Suppression annulée.');
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Historique des crises
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {attacks.length === 0
                ? 'Aucune crise enregistrée pour le moment.'
                : `${attacks.length} crise${attacks.length > 1 ? 's' : ''} enregistrée${attacks.length > 1 ? 's' : ''} sur cet appareil.`}
            </p>
          </div>
          <Link
            to="/crise/nouvelle"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
          >
            Noter une crise
          </Link>
        </div>

        {(feedback || lastDeleted) && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
          >
            <span>{feedback}</span>
            {lastDeleted && (
              <button
                type="button"
                onClick={handleUndo}
                className="min-h-12 rounded-xl bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-ink)]"
              >
                Annuler la suppression
              </button>
            )}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[var(--text-secondary)]">Chargement de l’historique…</p>
        ) : attacks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-sm text-[var(--text-secondary)]">
            Vos crises apparaîtront ici par ordre chronologique. Tout reste stocké localement sur
            cet appareil.
          </div>
        ) : (
          <ul className="space-y-3" aria-label="Liste chronologique des crises">
            {attacks.map((attack) => {
              const peak = getPeakIntensity(attack);
              const duration = getAttackDurationMinutes(attack);
              const symptomCount = countPresentSymptoms(attack);

              return (
                <li
                  key={attack.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)] capitalize">
                        {formatAttackDate(attack.startAt)}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {duration !== null ? `Durée : ${formatDurationFr(duration)}` : 'Crise en cours'}
                        {symptomCount > 0
                          ? ` · ${symptomCount} symptôme${symptomCount > 1 ? 's' : ''} présent${symptomCount > 1 ? 's' : ''}`
                          : ''}
                      </p>
                    </div>
                    <span className="inline-flex items-center rounded-lg border border-[var(--accent)]/50 bg-[var(--bg-elevated)] px-2.5 py-1 text-sm font-bold text-[var(--accent)]">
                      Intensité {peak}/10
                    </span>
                  </div>

                  {attack.notes && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {attack.notes}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/crise/${attack.id}`}
                      className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]/60"
                    >
                      Modifier / compléter
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(attack.id)}
                      className="min-h-12 rounded-xl border border-[var(--border-subtle)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Supprimer
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
