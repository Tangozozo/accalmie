import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { dailyLogRepo } from '../../data/repositories';
import { shiftDateKey, todayDateKey } from '../../domain/calendar';
import { SCALE_1_TO_5, mergeDailyLog, type DailyLogPatch } from '../../domain/dailyLog';
import type { DailyLog } from '../../domain/types';
import { TriStateField } from '../../ui/TriStateField';

function formatLongDateFr(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

interface ScaleFieldProps {
  label: string;
  lowLabel: string;
  highLabel: string;
  value: number | null;
  onChange: (next: number | null) => void;
}

function ScaleField({ label, lowLabel, highLabel, value, onChange }: ScaleFieldProps) {
  return (
    <fieldset className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 p-3">
      <legend className="flex w-full items-baseline justify-between text-sm font-medium text-[var(--text-primary)]">
        <span>{label}</span>
        <span className="text-xs text-[var(--text-secondary)]">
          {value !== null ? `${value}/5` : 'Non évalué'}
        </span>
      </legend>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5">
        <button
          type="button"
          role="radio"
          aria-checked={value === null}
          onClick={() => onChange(null)}
          className={`min-h-12 rounded-xl border px-1 text-xs font-semibold ${
            value === null
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          —
        </button>
        {SCALE_1_TO_5.map((level) => {
          const selected = value === level;
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${label} ${level} sur 5`}
              onClick={() => onChange(level)}
              className={`min-h-12 rounded-xl border text-sm font-semibold ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
              }`}
            >
              {level}
            </button>
          );
        })}
      </div>
      <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
        <span>1 : {lowLabel}</span>
        <span>5 : {highLabel}</span>
      </div>
    </fieldset>
  );
}

export function DailyLogPage() {
  const { date: paramDate } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const activeDate =
    paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : todayDateKey();

  const [existing, setExisting] = useState<DailyLog | undefined>(undefined);
  const [sleepHoursText, setSleepHoursText] = useState<string>('');
  const [caffeineText, setCaffeineText] = useState<string>('');
  const [form, setForm] = useState<DailyLogPatch>({
    sleepHours: null,
    sleepQuality: null,
    stress: null,
    hydration: null,
    caffeine: null,
    skippedMeal: 'unassessed',
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setStatusMessage('');
      const found = await dailyLogRepo.getByDate(activeDate);
      if (cancelled) return;

      setExisting(found);
      setForm({
        sleepHours: found?.sleepHours ?? null,
        sleepQuality: found?.sleepQuality ?? null,
        stress: found?.stress ?? null,
        hydration: found?.hydration ?? null,
        caffeine: found?.caffeine ?? null,
        skippedMeal: found?.skippedMeal ?? 'unassessed',
      });
      setSleepHoursText(found?.sleepHours !== null && found?.sleepHours !== undefined ? String(found.sleepHours) : '');
      setCaffeineText(found?.caffeine !== null && found?.caffeine !== undefined ? String(found.caffeine) : '');
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeDate]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedSleep = sleepHoursText.trim() === '' ? null : Number(sleepHoursText);
    const parsedCaffeine = caffeineText.trim() === '' ? null : Number(caffeineText);

    const log = mergeDailyLog(existing, activeDate, {
      ...form,
      sleepHours: parsedSleep !== null && !Number.isNaN(parsedSleep) ? parsedSleep : null,
      caffeine: parsedCaffeine !== null && !Number.isNaN(parsedCaffeine) ? Math.round(parsedCaffeine) : null,
    });
    await dailyLogRepo.save(log);
    setExisting(log);
    setStatusMessage('Journal enregistré sur cet appareil.');
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">Journal quotidien</h1>
          <p className="text-sm font-medium capitalize text-[var(--accent)]">
            {formatLongDateFr(activeDate)}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Tous les champs sont optionnels et restent « Non évalué » tant que vous ne les
            remplissez pas.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => navigate(`/journal/${shiftDateKey(activeDate, -1)}`)}
            className="min-h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
          >
            ← Veille
          </button>
          <button
            type="button"
            onClick={() => navigate(`/journal/${todayDateKey()}`)}
            className="min-h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
          >
            Aujourd’hui
          </button>
          <button
            type="button"
            onClick={() => navigate(`/journal/${shiftDateKey(activeDate, 1)}`)}
            className="min-h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
          >
            Lendemain →
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-[var(--text-secondary)]">Chargement…</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Heures de sommeil (0–24 h)
                </span>
                <input
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  value={sleepHoursText}
                  onChange={(e) => setSleepHoursText(e.target.value)}
                  placeholder="Non renseigné"
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Caféine (tasses / doses, 0–20)
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={1}
                  value={caffeineText}
                  onChange={(e) => setCaffeineText(e.target.value)}
                  placeholder="Non renseigné"
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </label>
            </div>

            <ScaleField
              label="Qualité du sommeil"
              lowLabel="Très mauvaise"
              highLabel="Très bonne"
              value={form.sleepQuality ?? null}
              onChange={(sleepQuality) => setForm((prev) => ({ ...prev, sleepQuality }))}
            />

            <ScaleField
              label="Niveau de stress"
              lowLabel="Calme"
              highLabel="Très élevé"
              value={form.stress ?? null}
              onChange={(stress) => setForm((prev) => ({ ...prev, stress }))}
            />

            <ScaleField
              label="Hydratation"
              lowLabel="Faible"
              highLabel="Bonne"
              value={form.hydration ?? null}
              onChange={(hydration) => setForm((prev) => ({ ...prev, hydration }))}
            />

            <TriStateField
              label="Repas sauté aujourd’hui"
              value={form.skippedMeal ?? 'unassessed'}
              onChange={(skippedMeal) => setForm((prev) => ({ ...prev, skippedMeal }))}
            />

            {statusMessage && (
              <p role="status" className="text-sm font-medium text-[var(--accent)]">
                {statusMessage}
              </p>
            )}

            <button
              type="submit"
              className="min-h-14 w-full rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Enregistrer le journal du jour
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
