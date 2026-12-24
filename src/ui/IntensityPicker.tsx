interface IntensityPickerProps {
  value: number;
  onChange: (level: number) => void;
  idPrefix?: string;
}

const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

function getLevelDescription(level: number): string {
  if (level === 0) return 'Aucune douleur';
  if (level <= 3) return 'Légère';
  if (level <= 6) return 'Modérée';
  if (level <= 8) return 'Forte';
  return 'Très forte';
}

export function IntensityPicker({ value, onChange, idPrefix = 'intensite' }: IntensityPickerProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="flex w-full items-baseline justify-between text-sm font-medium text-[var(--text-primary)]">
        <span>Intensité de la douleur (0 à 10)</span>
        <span className="text-xs font-semibold text-[var(--accent)]" aria-live="polite">
          {value}/10 — {getLevelDescription(value)}
        </span>
      </legend>

      <div
        role="radiogroup"
        aria-label="Intensité de la douleur de 0 à 10"
        className="grid grid-cols-6 gap-2 sm:grid-cols-11"
      >
        {LEVELS.map((level) => {
          const selected = value === level;
          return (
            <button
              key={level}
              id={`${idPrefix}-${level}`}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Intensité ${level} sur 10, ${getLevelDescription(level)}`}
              onClick={() => onChange(level)}
              className={`min-h-12 rounded-xl border text-base font-semibold ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] ring-2 ring-[var(--accent)]/50'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]/60'
              }`}
            >
              {level}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
