import { EncryptedBackupSchema, type EncryptedBackup } from './crypto';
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

export function serializeExportBundle(bundle: ExportBundle | EncryptedBackup): string {
  return JSON.stringify(bundle, null, 2);
}

export function buildExportFilename(exportedAt: string, encrypted = false): string {
  const datePart = exportedAt.slice(0, 10);
  return encrypted
    ? `accalmie-sauvegarde-chiffree-${datePart}.json`
    : `accalmie-export-${datePart}.json`;
}

export type ParsedImportFile =
  | { kind: 'plain'; bundle: ExportBundle }
  | { kind: 'encrypted'; encrypted: EncryptedBackup };

export function parseImportJsonText(jsonText: string): ParsedImportFile {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('Le fichier sélectionné n’est pas un JSON valide.');
  }

  const encryptedResult = EncryptedBackupSchema.safeParse(raw);
  if (encryptedResult.success) {
    return { kind: 'encrypted', encrypted: encryptedResult.data };
  }

  const plainResult = ExportBundleSchema.safeParse(raw);
  if (plainResult.success) {
    return { kind: 'plain', bundle: plainResult.data };
  }

  throw new Error('Format de sauvegarde Accalmie non reconnu ou incomplet.');
}
