import { getAttackDurationMinutes, getPeakIntensity } from './attack';
import { getAttackTouchedDateKeys, shiftDateKey, toDateKey, todayDateKey } from './calendar';
import {
  SYMPTOM_KEYS,
  type Attack,
  type DailyLog,
  type Intake,
  type Medication,
  type MedicationCategory,
  type SymptomKey,
} from './types';

export type AnalyticsPeriod = '30d' | '90d' | 'all';

export const BENCHMARK_WINDOW_DAYS = 30;
export const ATTACK_DAYS_BENCHMARK_THRESHOLD = 15;
export const SPECIFIC_ACUTE_BENCHMARK_THRESHOLD = 10;
export const SIMPLE_ANALGESIC_BENCHMARK_THRESHOLD = 15;

export const SPECIFIC_ACUTE_CATEGORIES: readonly MedicationCategory[] = [
  'triptan',
  'ergot',
  'opioid',
  'combination_analgesic',
];

export const SIMPLE_ANALGESIC_CATEGORIES: readonly MedicationCategory[] = [
  'paracetamol',
  'aspirin',
  'nsaid',
];

export interface DateWindowBounds {
  startKey: string;
  endKey: string;
  days: number;
}

/**
 * Fenêtre exacte de N jours calendaires inclusifs : [J-(N-1) .. J].
 * Pour N = 30 : J-29 est inclus (30e jour), J-30 est exclu.
 */
export function getWindowDateBounds(referenceDateKey: string, days: number): DateWindowBounds {
  const safeDays = Math.max(1, Math.floor(days));
  return {
    startKey: shiftDateKey(referenceDateKey, -(safeDays - 1)),
    endKey: referenceDateKey,
    days: safeDays,
  };
}

export function isDateKeyInWindow(dateKey: string, bounds: DateWindowBounds): boolean {
  return dateKey >= bounds.startKey && dateKey <= bounds.endKey;
}

export function countAttackDaysInWindow(
  attacks: readonly Attack[],
  bounds: DateWindowBounds,
): number {
  const days = new Set<string>();
  for (const attack of attacks) {
    for (const dayKey of getAttackTouchedDateKeys(attack)) {
      if (isDateKeyInWindow(dayKey, bounds)) {
        days.add(dayKey);
      }
    }
  }
  return days.size;
}

export function countMedicationDaysInWindow(
  intakes: readonly Intake[],
  medications: readonly Medication[],
  categories: readonly MedicationCategory[],
  bounds: DateWindowBounds,
): number {
  const categorySet = new Set<MedicationCategory>(categories);
  const medById = new Map<string, Medication>(medications.map((m) => [m.id, m]));
  const days = new Set<string>();

  for (const intake of intakes) {
    const med = medById.get(intake.medicationId);
    if (!med || !categorySet.has(med.category)) {
      continue;
    }
    const dayKey = toDateKey(intake.takenAt, intake.timezone);
    if (isDateKeyInWindow(dayKey, bounds)) {
      days.add(dayKey);
    }
  }

  return days.size;
}

export interface BenchmarkMetric {
  count: number;
  threshold: number;
  reached: boolean;
}

export interface Benchmarks30d {
  bounds: DateWindowBounds;
  attackDays: BenchmarkMetric;
  specificAcuteDays: BenchmarkMetric;
  simpleAnalgesicDays: BenchmarkMetric;
}

export function computeBenchmarks30d(input: {
  attacks: readonly Attack[];
  intakes: readonly Intake[];
  medications: readonly Medication[];
  referenceDateKey?: string;
}): Benchmarks30d {
  const ref = input.referenceDateKey ?? todayDateKey();
  const bounds = getWindowDateBounds(ref, BENCHMARK_WINDOW_DAYS);

  const attackDaysCount = countAttackDaysInWindow(input.attacks, bounds);
  const specificAcuteCount = countMedicationDaysInWindow(
    input.intakes,
    input.medications,
    SPECIFIC_ACUTE_CATEGORIES,
    bounds,
  );
  const simpleAnalgesicCount = countMedicationDaysInWindow(
    input.intakes,
    input.medications,
    SIMPLE_ANALGESIC_CATEGORIES,
    bounds,
  );

  return {
    bounds,
    attackDays: {
      count: attackDaysCount,
      threshold: ATTACK_DAYS_BENCHMARK_THRESHOLD,
      reached: attackDaysCount >= ATTACK_DAYS_BENCHMARK_THRESHOLD,
    },
    specificAcuteDays: {
      count: specificAcuteCount,
      threshold: SPECIFIC_ACUTE_BENCHMARK_THRESHOLD,
      reached: specificAcuteCount >= SPECIFIC_ACUTE_BENCHMARK_THRESHOLD,
    },
    simpleAnalgesicDays: {
      count: simpleAnalgesicCount,
      threshold: SIMPLE_ANALGESIC_BENCHMARK_THRESHOLD,
      reached: simpleAnalgesicCount >= SIMPLE_ANALGESIC_BENCHMARK_THRESHOLD,
    },
  };
}

export interface SymptomStat {
  key: SymptomKey;
  present: number;
  absent: number;
  evaluated: number;
  unassessed: number;
  presentRatePercent: number | null;
}

export interface TriggerAssociation {
  trigger: string;
  count: number;
  sharePercent: number;
}

export interface SleepAssociation {
  daysWithAttackCount: number;
  daysWithoutAttackCount: number;
  avgSleepWithAttack: number | null;
  avgSleepWithoutAttack: number | null;
}

export interface PeriodSummary {
  period: AnalyticsPeriod;
  attackCount: number;
  uniqueAttackDays: number;
  averagePeakIntensity: number | null;
  maxPeakIntensity: number | null;
  averageDurationMinutes: number | null;
  symptomStats: SymptomStat[];
  associatedTriggers: TriggerAssociation[];
  sleepAssociation: SleepAssociation;
}

export function computePeriodSummary(input: {
  attacks: readonly Attack[];
  dailyLogs: readonly DailyLog[];
  period: AnalyticsPeriod;
  referenceDateKey?: string;
}): PeriodSummary {
  const ref = input.referenceDateKey ?? todayDateKey();
  const bounds =
    input.period === '30d'
      ? getWindowDateBounds(ref, 30)
      : input.period === '90d'
        ? getWindowDateBounds(ref, 90)
        : null;

  const uniqueDays = new Set<string>();
  const scopedAttacks: Attack[] = [];

  for (const attack of input.attacks) {
    const touched = getAttackTouchedDateKeys(attack);
    const matchingDays = bounds ? touched.filter((d) => isDateKeyInWindow(d, bounds)) : touched;
    if (matchingDays.length > 0) {
      scopedAttacks.push(attack);
      for (const dayKey of matchingDays) {
        uniqueDays.add(dayKey);
      }
    }
  }

  let peakSum = 0;
  let maxPeak: number | null = null;
  let durationSum = 0;
  let durationCount = 0;
  const triggerCounts = new Map<string, number>();

  for (const attack of scopedAttacks) {
    const peak = getPeakIntensity(attack);
    peakSum += peak;
    maxPeak = maxPeak === null ? peak : Math.max(maxPeak, peak);

    const dur = getAttackDurationMinutes(attack);
    if (dur !== null) {
      durationSum += dur;
      durationCount += 1;
    }

    for (const trigger of attack.triggers) {
      triggerCounts.set(trigger, (triggerCounts.get(trigger) ?? 0) + 1);
    }
  }

  const symptomStats: SymptomStat[] = SYMPTOM_KEYS.map((key) => {
    let present = 0;
    let absent = 0;
    let unassessed = 0;
    for (const attack of scopedAttacks) {
      const value = attack.symptoms[key];
      if (value === 'present') present += 1;
      else if (value === 'absent') absent += 1;
      else unassessed += 1;
    }
    const evaluated = present + absent;
    return {
      key,
      present,
      absent,
      evaluated,
      unassessed,
      presentRatePercent: evaluated > 0 ? Math.round((present / evaluated) * 100) : null,
    };
  });

  const associatedTriggers: TriggerAssociation[] = Array.from(triggerCounts.entries())
    .map(([trigger, count]) => ({
      trigger,
      count,
      sharePercent: scopedAttacks.length > 0 ? Math.round((count / scopedAttacks.length) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.trigger.localeCompare(b.trigger, 'fr'));

  // Comparaison sommeil : uniquement sur jours où sleepHours !== null
  const scopedLogs = bounds
    ? input.dailyLogs.filter((log) => isDateKeyInWindow(log.date, bounds))
    : input.dailyLogs;

  let sleepWithSum = 0;
  let sleepWithCount = 0;
  let sleepWithoutSum = 0;
  let sleepWithoutCount = 0;

  for (const log of scopedLogs) {
    if (log.sleepHours === null) continue;
    if (uniqueDays.has(log.date)) {
      sleepWithSum += log.sleepHours;
      sleepWithCount += 1;
    } else {
      sleepWithoutSum += log.sleepHours;
      sleepWithoutCount += 1;
    }
  }

  return {
    period: input.period,
    attackCount: scopedAttacks.length,
    uniqueAttackDays: uniqueDays.size,
    averagePeakIntensity:
      scopedAttacks.length > 0 ? Math.round((peakSum / scopedAttacks.length) * 10) / 10 : null,
    maxPeakIntensity: maxPeak,
    averageDurationMinutes: durationCount > 0 ? Math.round(durationSum / durationCount) : null,
    symptomStats,
    associatedTriggers,
    sleepAssociation: {
      daysWithAttackCount: sleepWithCount,
      daysWithoutAttackCount: sleepWithoutCount,
      avgSleepWithAttack:
        sleepWithCount > 0 ? Math.round((sleepWithSum / sleepWithCount) * 10) / 10 : null,
      avgSleepWithoutAttack:
        sleepWithoutCount > 0 ? Math.round((sleepWithoutSum / sleepWithoutCount) * 10) / 10 : null,
    },
  };
}

export interface MonthlySeriesPoint {
  monthKey: string;
  label: string;
  attackDays: number;
  attackCount: number;
  avgIntensity: number | null;
}

export function buildMonthlySeries(
  attacks: readonly Attack[],
  referenceDateKey?: string,
  monthsCount = 6,
): MonthlySeriesPoint[] {
  const ref = referenceDateKey ?? todayDateKey();
  const [refYearStr, refMonthStr] = ref.split('-');
  const refYear = Number(refYearStr) || new Date().getUTCFullYear();
  const refMonthIndex = (Number(refMonthStr) || 1) - 1;

  const points: MonthlySeriesPoint[] = [];

  for (let offset = monthsCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(refYear, refMonthIndex - offset, 15, 12, 0, 0));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('fr-FR', {
      month: 'short',
      timeZone: 'UTC',
    }).format(d);

    const daysInMonth = new Set<string>();
    let attackCount = 0;
    let peakSum = 0;

    for (const attack of attacks) {
      const touched = getAttackTouchedDateKeys(attack).filter((k) => k.startsWith(`${monthKey}-`));
      if (touched.length > 0) {
        attackCount += 1;
        peakSum += getPeakIntensity(attack);
        for (const dayKey of touched) {
          daysInMonth.add(dayKey);
        }
      }
    }

    points.push({
      monthKey,
      label,
      attackDays: daysInMonth.size,
      attackCount,
      avgIntensity: attackCount > 0 ? Math.round((peakSum / attackCount) * 10) / 10 : null,
    });
  }

  return points;
}
