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
  const isAssessed = value !== 'unassessed';

  return (
    <fieldset className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/75 p-3.5">
      <legend className="float-left mb-2.5 w-full text-sm font-medium text-[var(--text-primary)]">
        {label}
      </legend>
      <div
        role="radiogroup"
        aria-label={label}
        className="clear-both relative grid grid-cols-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
      >
        {/* Indicateur glissant GPU : neutre sur Non évalué, lavande uniquement sur Oui / Non */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg ${
            isAssessed
              ? 'bg-[var(--accent)] shadow-[0_4px_14px_-4px_rgba(167,155,255,0.6)]'
              : 'border border-[var(--border-strong)] bg-[var(--bg-surface)]'
          }`}
          style={{
            transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
            transition:
              'transform 180ms var(--ease-in-out), background-color 160ms var(--ease-out)',
          }}
        />
        {OPTIONS.map((option) => {
          const selected = value === option.value;
          const activeTextClass = selected
            ? isAssessed
              ? 'text-[var(--accent-ink)]'
              : 'text-[var(--text-primary)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]';

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`relative z-10 inline-flex min-h-12 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold whitespace-nowrap sm:gap-1.5 sm:px-2 sm:text-sm ${activeTextClass}`}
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
