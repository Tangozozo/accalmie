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
  const ratio = Math.max(0.04, value / 10);

  return (
    <fieldset className="space-y-3">
      <legend className="flex w-full items-baseline justify-between text-sm font-medium text-[var(--text-primary)]">
        <span>Intensité de la douleur (0 à 10)</span>
        <span
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--accent)]"
          aria-live="polite"
        >
          {value}/10 — {getLevelDescription(value)}
        </span>
      </legend>

      {/* Jauge liquide GPU-composite (transform: scaleX) */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
      >
        <div
          className="h-full origin-left rounded-full bg-gradient-to-r from-[#6f66c8] via-[#a79bff] to-[#d0c9ff]"
          style={{
            transform: `scaleX(${ratio})`,
            transition: 'transform 180ms var(--ease-in-out)',
          }}
        />
      </div>

      <div
        role="radiogroup"
        aria-label="Intensité de la douleur de 0 à 10"
        className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-11"
      >
        {LEVELS.map((level) => {
          const selected = value === level;
          const filled = level <= value && value > 0;
          return (
            <button
              key={level}
              id={`${idPrefix}-${level}`}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Intensité ${level} sur 10, ${getLevelDescription(level)}`}
              onClick={() => onChange(level)}
              className={`min-h-12 rounded-xl border text-base font-semibold tabular-nums ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] shadow-[0_6px_18px_-4px_rgba(167,155,255,0.65)] ring-2 ring-[var(--accent)]/40'
                  : filled
                    ? 'border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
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
