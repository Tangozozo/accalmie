import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { attackRepo, dailyLogRepo, intakeRepo } from '../../data/repositories';
import {
  countPresentSymptoms,
  formatDurationFr,
  getAttackDurationMinutes,
  getPeakIntensity,
} from '../../domain/attack';
import {
  buildDaySummaries,
  buildMonthGrid,
  countUniqueAttackDays,
  filterAttacks,
  formatMonthLabelFr,
  todayDateKey,
} from '../../domain/calendar';
import type { Attack, DailyLog, Intake } from '../../domain/types';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;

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
  const [intakes, setIntakes] = useState<Intake[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<string>(initialFeedback);
  const [lastDeleted, setLastDeleted] = useState<Attack | null>(null);

  const now = new Date();
  const [viewYear, setViewYear] = useState<number>(now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => todayDateKey());

  // Filtres historique
  const [onlyCurrentMonth, setOnlyCurrentMonth] = useState<boolean>(false);
  const [minIntensity, setMinIntensity] = useState<number | null>(null);
  const [onlyWithIntakes, setOnlyWithIntakes] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [attackRows, intakeRows, logRows] = await Promise.all([
        attackRepo.list(),
        intakeRepo.list(),
        dailyLogRepo.list(),
      ]);
      if (!cancelled) {
        setAttacks(attackRows);
        setIntakes(intakeRows);
        setDailyLogs(logRows);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const gridCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const daySummaries = useMemo(
    () => buildDaySummaries({ attacks, intakes, dailyLogs }),
    [attacks, intakes, dailyLogs],
  );
  const filteredAttacks = useMemo(
    () =>
      filterAttacks(attacks, intakes, {
        ...(onlyCurrentMonth ? { monthPrefix } : {}),
        minIntensity,
        onlyWithIntakes,
      }),
    [attacks, intakes, monthPrefix, onlyCurrentMonth, minIntensity, onlyWithIntakes],
  );
  const uniqueDaysCount = useMemo(() => countUniqueAttackDays(attacks), [attacks]);

  function changeMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 15));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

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

  const selectedDay = daySummaries[selectedDateKey];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Mois précédent"
            className="min-h-12 min-w-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm font-semibold text-[var(--text-primary)]"
          >
            ←
          </button>
          <h2 className="text-base font-semibold capitalize text-[var(--text-primary)]">
            {formatMonthLabelFr(viewYear, viewMonth)}
          </h2>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Mois suivant"
            className="min-h-12 min-w-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm font-semibold text-[var(--text-primary)]"
          >
            →
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--text-secondary)]">
          {WEEKDAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1" role="group" aria-label="Calendrier mensuel">
          {gridCells.map((cell) => {
            const summary = daySummaries[cell.dateKey];
            const isSelected = selectedDateKey === cell.dateKey;
            const hasAttack = Boolean(summary && summary.attacks.length > 0);
            const hasIntake = Boolean(summary && summary.intakes.length > 0);
            const hasLog = Boolean(summary?.hasDailyLog);

            return (
              <button
                key={cell.dateKey}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${cell.dateKey}${hasAttack ? `, intensité ${summary?.peakIntensity}/10` : ''}${hasIntake ? ', prise médicamenteuse' : ''}${hasLog ? ', journal renseigné' : ''}`}
                onClick={() => setSelectedDateKey(cell.dateKey)}
                className={`flex min-h-12 flex-col items-center justify-center rounded-xl border p-1 text-xs ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] font-bold'
                    : hasAttack
                      ? 'border-[var(--accent)]/60 bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-primary)]'
                } ${cell.inCurrentMonth ? '' : 'text-[var(--text-secondary)]'}`}
              >
                <span>{cell.dayOfMonth}</span>
                <span className="text-[10px] leading-tight">
                  {hasAttack ? `${summary?.peakIntensity}/10` : ''}
                  {hasIntake ? ' M' : ''}
                  {hasLog ? ' J' : ''}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[var(--text-secondary)]">
          Repères : intensité max (ex. 7/10) · <strong>M</strong> = prise médicamenteuse ·{' '}
          <strong>J</strong> = journal quotidien.
        </p>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Jour sélectionné : {selectedDateKey}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/journal/${selectedDateKey}`}
                className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
              >
                {selectedDay?.hasDailyLog ? 'Voir le journal' : 'Remplir le journal'}
              </Link>
              <Link
                to="/medicaments"
                className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
              >
                Prises
              </Link>
            </div>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {selectedDay?.attacks.length
              ? `${selectedDay.attacks.length} crise${selectedDay.attacks.length > 1 ? 's' : ''} (pic ${selectedDay.peakIntensity}/10)`
              : 'Aucune crise notée ce jour'}
            {selectedDay?.intakes.length
              ? ` · ${selectedDay.intakes.length} prise${selectedDay.intakes.length > 1 ? 's' : ''}`
              : ''}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Historique des crises
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {attacks.length === 0
                ? 'Aucune crise enregistrée pour le moment.'
                : `${attacks.length} crise${attacks.length > 1 ? 's' : ''} sur ${uniqueDaysCount} jour${uniqueDaysCount > 1 ? 's' : ''} distinct${uniqueDaysCount > 1 ? 's' : ''}.`}
            </p>
          </div>
          <Link
            to="/crise/nouvelle"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
          >
            Noter une crise
          </Link>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Filtres de l’historique">
          <button
            type="button"
            aria-pressed={onlyCurrentMonth}
            onClick={() => setOnlyCurrentMonth((prev) => !prev)}
            className={`min-h-12 rounded-xl border px-3 text-xs font-semibold ${
              onlyCurrentMonth
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            Mois affiché
          </button>
          <button
            type="button"
            aria-pressed={minIntensity === 7}
            onClick={() => setMinIntensity((prev) => (prev === 7 ? null : 7))}
            className={`min-h-12 rounded-xl border px-3 text-xs font-semibold ${
              minIntensity === 7
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            Intensité ≥ 7
          </button>
          <button
            type="button"
            aria-pressed={onlyWithIntakes}
            onClick={() => setOnlyWithIntakes((prev) => !prev)}
            className={`min-h-12 rounded-xl border px-3 text-xs font-semibold ${
              onlyWithIntakes
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            Avec prise
          </button>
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
        ) : filteredAttacks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-sm text-[var(--text-secondary)]">
            {attacks.length === 0
              ? 'Vos crises apparaîtront ici par ordre chronologique. Tout reste stocké localement sur cet appareil.'
              : 'Aucune crise ne correspond aux filtres sélectionnés.'}
          </div>
        ) : (
          <ul className="space-y-3" aria-label="Liste chronologique des crises">
            {filteredAttacks.map((attack) => {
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
