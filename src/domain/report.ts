import {
  computeBenchmarks30d,
  computePeriodSummary,
  getWindowDateBounds,
  isDateKeyInWindow,
  type AnalyticsPeriod,
  type Benchmarks30d,
  type PeriodSummary,
} from './analytics';
import { toDateKey, todayDateKey } from './calendar';
import { MEDICATION_CATEGORY_LABELS } from './medication';
import type { Attack, DailyLog, Intake, Medication } from './types';

export interface MedicationReportRow {
  medicationId: string;
  name: string;
  categoryLabel: string;
  intakeCount: number;
  distinctDays: number;
  relief2hCompleteOrPartial: number;
  relief2hEvaluated: number;
}

export interface DoctorReport {
  generatedAt: string;
  period: AnalyticsPeriod;
  periodLabel: string;
  summary: PeriodSummary;
  benchmarks30d: Benchmarks30d;
  medicationRows: MedicationReportRow[];
  disclaimer: string;
}

const PERIOD_LABELS: Record<AnalyticsPeriod, string> = {
  '30d': '30 derniers jours',
  '90d': '90 derniers jours',
  all: 'Toute la période enregistrée',
};

export function buildDoctorReport(input: {
  attacks: readonly Attack[];
  intakes: readonly Intake[];
  medications: readonly Medication[];
  dailyLogs: readonly DailyLog[];
  period: AnalyticsPeriod;
  referenceDateKey?: string;
  now?: string;
}): DoctorReport {
  const ref = input.referenceDateKey ?? todayDateKey();
  const generatedAt = input.now ?? new Date().toISOString();

  const summary = computePeriodSummary({
    attacks: input.attacks,
    dailyLogs: input.dailyLogs,
    period: input.period,
    referenceDateKey: ref,
  });

  const benchmarks30d = computeBenchmarks30d({
    attacks: input.attacks,
    intakes: input.intakes,
    medications: input.medications,
    referenceDateKey: ref,
  });

  const bounds =
    input.period === '30d'
      ? getWindowDateBounds(ref, 30)
      : input.period === '90d'
        ? getWindowDateBounds(ref, 90)
        : null;

  const medById = new Map<string, Medication>(input.medications.map((m) => [m.id, m]));
  const statsByMed = new Map<
    string,
    {
      name: string;
      categoryLabel: string;
      intakeCount: number;
      days: Set<string>;
      relief2hPositive: number;
      relief2hEvaluated: number;
    }
  >();

  for (const intake of input.intakes) {
    const dayKey = toDateKey(intake.takenAt, intake.timezone);
    if (bounds && !isDateKeyInWindow(dayKey, bounds)) {
      continue;
    }
    const med = medById.get(intake.medicationId);
    const name = med?.name ?? 'Médicament';
    const categoryLabel = med ? MEDICATION_CATEGORY_LABELS[med.category] : 'Autre';

    let entry = statsByMed.get(intake.medicationId);
    if (!entry) {
      entry = {
        name,
        categoryLabel,
        intakeCount: 0,
        days: new Set<string>(),
        relief2hPositive: 0,
        relief2hEvaluated: 0,
      };
      statsByMed.set(intake.medicationId, entry);
    }

    entry.intakeCount += 1;
    entry.days.add(dayKey);
    if (intake.relief2h !== 'unassessed') {
      entry.relief2hEvaluated += 1;
      if (intake.relief2h === 'complete' || intake.relief2h === 'partial') {
        entry.relief2hPositive += 1;
      }
    }
  }

  const medicationRows: MedicationReportRow[] = Array.from(statsByMed.entries())
    .map(([medicationId, entry]) => ({
      medicationId,
      name: entry.name,
      categoryLabel: entry.categoryLabel,
      intakeCount: entry.intakeCount,
      distinctDays: entry.days.size,
      relief2hCompleteOrPartial: entry.relief2hPositive,
      relief2hEvaluated: entry.relief2hEvaluated,
    }))
    .sort((a, b) => b.distinctDays - a.distinctDays || a.name.localeCompare(b.name, 'fr'));

  return {
    generatedAt,
    period: input.period,
    periodLabel: PERIOD_LABELS[input.period],
    summary,
    benchmarks30d,
    medicationRows,
    disclaimer:
      'Synthèse de suivi personnel générée localement par Accalmie. Ne constitue pas un diagnostic médical et ne contient aucune recommandation de traitement ou de dose.',
  };
}
