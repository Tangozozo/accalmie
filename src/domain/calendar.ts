import { getLocalTimezone, getPeakIntensity } from './attack';
import type { Attack, DailyLog, Intake } from './types';

export function toDateKey(isoUtc: string, timezone?: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return isoUtc.slice(0, 10);
  }
  const tz = timezone || getLocalTimezone();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback sur le format local si le fuseau est inconnu
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayDateKey(now = new Date(), timezone?: string): string {
  return toDateKey(now.toISOString(), timezone);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!year || !month || !day) {
    return dateKey;
  }
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays, 12, 0, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

/**
 * Une crise passant minuit compte sur chaque jour calendaire touché (dans son fuseau).
 */
export function getAttackTouchedDateKeys(attack: Attack): string[] {
  const startKey = toDateKey(attack.startAt, attack.timezone);
  if (!attack.endAt) {
    return [startKey];
  }
  const endKey = toDateKey(attack.endAt, attack.timezone);
  if (endKey <= startKey) {
    return [startKey];
  }

  const keys: string[] = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 366) {
    keys.push(cursor);
    cursor = shiftDateKey(cursor, 1);
    guard += 1;
  }
  return keys;
}

/**
 * Deux crises le même jour comptent pour 1 seul jour ; une crise passant minuit compte sur chaque jour touché.
 */
export function countUniqueAttackDays(attacks: readonly Attack[]): number {
  const days = new Set<string>();
  for (const attack of attacks) {
    for (const dayKey of getAttackTouchedDateKeys(attack)) {
      days.add(dayKey);
    }
  }
  return days.size;
}

export interface CalendarCell {
  dateKey: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
}

/**
 * Grille mensuelle lundi -> dimanche (42 ou 35 cases complètes).
 */
export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1, 12, 0, 0));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 12, 0, 0)).getUTCDate();
  const mondayOffset = (firstOfMonth.getUTCDay() + 6) % 7;

  const pad = (n: number) => String(n).padStart(2, '0');
  const firstKey = `${year}-${pad(monthIndex + 1)}-01`;
  const gridStartKey = shiftDateKey(firstKey, -mondayOffset);

  const totalCells = mondayOffset + daysInMonth > 35 ? 42 : 35;
  const cells: CalendarCell[] = [];
  let cursor = gridStartKey;
  const currentMonthPrefix = `${year}-${pad(monthIndex + 1)}-`;

  for (let i = 0; i < totalCells; i += 1) {
    const dayOfMonth = Number(cursor.slice(8, 10));
    cells.push({
      dateKey: cursor,
      dayOfMonth,
      inCurrentMonth: cursor.startsWith(currentMonthPrefix),
    });
    cursor = shiftDateKey(cursor, 1);
  }

  return cells;
}

export interface DaySummary {
  dateKey: string;
  attacks: Attack[];
  peakIntensity: number | null;
  intakes: Intake[];
  hasDailyLog: boolean;
}

export function buildDaySummaries(input: {
  attacks: readonly Attack[];
  intakes: readonly Intake[];
  dailyLogs: readonly DailyLog[];
}): Record<string, DaySummary> {
  const summaries: Record<string, DaySummary> = {};

  function getOrCreate(dateKey: string): DaySummary {
    const existing = summaries[dateKey];
    if (existing) {
      return existing;
    }
    const created: DaySummary = {
      dateKey,
      attacks: [],
      peakIntensity: null,
      intakes: [],
      hasDailyLog: false,
    };
    summaries[dateKey] = created;
    return created;
  }

  for (const attack of input.attacks) {
    const peak = getPeakIntensity(attack);
    for (const dayKey of getAttackTouchedDateKeys(attack)) {
      const summary = getOrCreate(dayKey);
      summary.attacks.push(attack);
      summary.peakIntensity =
        summary.peakIntensity === null ? peak : Math.max(summary.peakIntensity, peak);
    }
  }

  for (const intake of input.intakes) {
    const dayKey = toDateKey(intake.takenAt, intake.timezone);
    const summary = getOrCreate(dayKey);
    summary.intakes.push(intake);
  }

  for (const log of input.dailyLogs) {
    const summary = getOrCreate(log.date);
    summary.hasDailyLog = true;
  }

  return summaries;
}

export interface AttackHistoryFilter {
  monthPrefix?: string;
  minIntensity?: number | null;
  onlyWithIntakes?: boolean;
}

export function filterAttacks(
  attacks: readonly Attack[],
  intakes: readonly Intake[],
  filter: AttackHistoryFilter,
): Attack[] {
  const attackIdsWithIntake = new Set<string>();
  const dayKeysWithIntake = new Set<string>();

  for (const intake of intakes) {
    if (intake.attackId) {
      attackIdsWithIntake.add(intake.attackId);
    }
    dayKeysWithIntake.add(toDateKey(intake.takenAt, intake.timezone));
  }

  return attacks.filter((attack) => {
    const touchedDays = getAttackTouchedDateKeys(attack);
    if (filter.monthPrefix && !touchedDays.some((d) => d.startsWith(filter.monthPrefix ?? ''))) {
      return false;
    }
    if (filter.minIntensity !== undefined && filter.minIntensity !== null) {
      if (getPeakIntensity(attack) < filter.minIntensity) {
        return false;
      }
    }
    if (filter.onlyWithIntakes) {
      const linked = attackIdsWithIntake.has(attack.id);
      const sameDay = touchedDays.some((d) => dayKeysWithIntake.has(d));
      if (!linked && !sameDay) {
        return false;
      }
    }
    return true;
  });
}

export function formatMonthLabelFr(year: number, monthIndex: number): string {
  const date = new Date(Date.UTC(year, monthIndex, 15, 12, 0, 0));
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
