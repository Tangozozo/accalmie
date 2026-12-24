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
  return (
    <fieldset className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/60 p-3">
      <legend className="text-sm font-medium text-[var(--text-primary)]">{label}</legend>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2">
        {OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold sm:text-sm ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
