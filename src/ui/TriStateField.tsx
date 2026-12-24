import type { TriState } from '../domain/types';

interface TriStateFieldProps {
  label: string;
  value: TriState;
  onChange: (next: TriState) => void;
}

const OPTIONS: ReadonlyArray<{ value: TriState; label: string; mark: string }> = [
  { value: 'present', label: 'Oui', mark: '✓' },
  { value: 'absent', label: 'Non', mark: '✕' },
  { value: 'unassessed', label: 'Non évalué', mark: '—' },
];

export function TriStateField({ label, value, onChange }: TriStateFieldProps) {
  const activeIndex = Math.max(
    0,
    OPTIONS.findIndex((o) => o.value === value),
  );

  return (
    <fieldset className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/70 p-3">
      <legend className="text-sm font-medium text-[var(--text-primary)]">{label}</legend>
      <div
        role="radiogroup"
        aria-label={label}
        className="relative grid grid-cols-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
      >
        {/* Indicateur glissant GPU-composite interruptible (Emil Kowalski) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-[var(--accent)] shadow-[0_4px_14px_-4px_rgba(167,155,255,0.6)]"
          style={{
            transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
            transition: 'transform 180ms var(--ease-in-out)',
          }}
        />
        {OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`relative z-10 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold sm:text-sm ${
                selected
                  ? 'text-[var(--accent-ink)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span aria-hidden="true">{option.mark}</span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
