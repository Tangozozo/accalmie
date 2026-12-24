import { generateUuid } from './attack';
import { DailyLogSchema, type DailyLog, type TriState } from './types';

export const SCALE_1_TO_5 = [1, 2, 3, 4, 5] as const;

export interface DailyLogPatch {
  sleepHours?: number | null;
  sleepQuality?: number | null;
  stress?: number | null;
  hydration?: number | null;
  caffeine?: number | null;
  skippedMeal?: TriState;
}

export function createEmptyDailyLog(date: string, now?: string, id?: string): DailyLog {
  const timestamp = now ?? new Date().toISOString();
  return DailyLogSchema.parse({
    id: id ?? generateUuid(),
    createdAt: timestamp,
    updatedAt: timestamp,
    date,
  });
}

export function mergeDailyLog(
  existing: DailyLog | undefined,
  date: string,
  patch: DailyLogPatch,
  now?: string,
): DailyLog {
  const timestamp = now ?? new Date().toISOString();
  const base = existing ?? createEmptyDailyLog(date, timestamp);
  return DailyLogSchema.parse({
    ...base,
    ...patch,
    date,
    updatedAt: timestamp,
  });
}
