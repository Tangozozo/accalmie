import {
  CURRENT_SCHEMA_VERSION,
  ExportBundleSchema,
  type Attack,
  type DailyLog,
  type ExportBundle,
  type Intake,
  type Medication,
  type Settings,
} from './types';

export interface ExportDataInput {
  attacks: Attack[];
  intakes: Intake[];
  medications: Medication[];
  dailyLogs: DailyLog[];
  settings: Settings | null;
}

export function buildExportBundle(input: ExportDataInput, now?: string): ExportBundle {
  const exportedAt = now ?? new Date().toISOString();
  return ExportBundleSchema.parse({
    app: 'accalmie',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt,
    counts: {
      attacks: input.attacks.length,
      intakes: input.intakes.length,
      medications: input.medications.length,
      dailyLogs: input.dailyLogs.length,
    },
    data: {
      attacks: input.attacks,
      intakes: input.intakes,
      medications: input.medications,
      dailyLogs: input.dailyLogs,
      settings: input.settings,
    },
  });
}

export function serializeExportBundle(bundle: ExportBundle): string {
  return JSON.stringify(bundle, null, 2);
}

export function buildExportFilename(exportedAt: string): string {
  const datePart = exportedAt.slice(0, 10);
  return `accalmie-export-${datePart}.json`;
}
