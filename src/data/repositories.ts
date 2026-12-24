import { buildExportBundle } from '../domain/export';
import {
  AttackDraftPayloadSchema,
  AttackSchema,
  CURRENT_SCHEMA_VERSION,
  DailyLogSchema,
  DraftSchema,
  ExportBundleSchema,
  IntakeSchema,
  MedicationSchema,
  SettingsSchema,
  type Attack,
  type AttackDraftPayload,
  type DailyLog,
  type Draft,
  type ExportBundle,
  type Intake,
  type Medication,
  type Settings,
} from '../domain/types';
import { db, type AccalmieDB } from './db';

export const NEW_ATTACK_DRAFT_ID = 'attack-new';

export function attackDraftKey(attackId?: string): string {
  return attackId ? `attack-${attackId}` : NEW_ATTACK_DRAFT_ID;
}

export function createDefaultSettings(now = new Date().toISOString()): Settings {
  return SettingsSchema.parse({
    id: 'default',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: 'dark',
    enabledModules: {
      menstrualCycle: false,
    },
    lastBackupAt: null,
    updatedAt: now,
  });
}

export function createRepositories(database: AccalmieDB = db) {
  const attackRepo = {
    async list(): Promise<Attack[]> {
      return database.attacks.orderBy('startAt').reverse().toArray();
    },

    async getById(id: string): Promise<Attack | undefined> {
      return database.attacks.get(id);
    },

    async save(attack: Attack): Promise<Attack> {
      const validated = AttackSchema.parse(attack);
      await database.attacks.put(validated);
      return validated;
    },

    async remove(id: string): Promise<Attack | undefined> {
      const existing = await database.attacks.get(id);
      if (existing) {
        await database.attacks.delete(id);
      }
      return existing;
    },

    async restore(attack: Attack): Promise<Attack> {
      const validated = AttackSchema.parse(attack);
      await database.attacks.put(validated);
      return validated;
    },
  };

  const medicationRepo = {
    async list(includeArchived = false): Promise<Medication[]> {
      const all = await database.medications.orderBy('name').toArray();
      return includeArchived ? all : all.filter((m) => !m.archived);
    },

    async save(medication: Medication): Promise<Medication> {
      const validated = MedicationSchema.parse(medication);
      await database.medications.put(validated);
      return validated;
    },

    async toggleArchive(id: string, now = new Date().toISOString()): Promise<Medication | undefined> {
      const existing = await database.medications.get(id);
      if (!existing) return undefined;
      const updated = MedicationSchema.parse({
        ...existing,
        archived: !existing.archived,
        updatedAt: now,
      });
      await database.medications.put(updated);
      return updated;
    },
  };

  const intakeRepo = {
    async list(): Promise<Intake[]> {
      return database.intakes.orderBy('takenAt').reverse().toArray();
    },

    async listByAttack(attackId: string): Promise<Intake[]> {
      const rows = await database.intakes.where('attackId').equals(attackId).toArray();
      return rows.sort((a, b) => b.takenAt.localeCompare(a.takenAt));
    },

    async save(intake: Intake): Promise<Intake> {
      const validated = IntakeSchema.parse(intake);
      await database.intakes.put(validated);
      return validated;
    },

    async remove(id: string): Promise<Intake | undefined> {
      const existing = await database.intakes.get(id);
      if (existing) {
        await database.intakes.delete(id);
      }
      return existing;
    },

    async restore(intake: Intake): Promise<Intake> {
      const validated = IntakeSchema.parse(intake);
      await database.intakes.put(validated);
      return validated;
    },
  };

  const dailyLogRepo = {
    async list(): Promise<DailyLog[]> {
      return database.dailyLogs.orderBy('date').reverse().toArray();
    },

    async getByDate(date: string): Promise<DailyLog | undefined> {
      return database.dailyLogs.where('date').equals(date).first();
    },

    async save(log: DailyLog): Promise<DailyLog> {
      const validated = DailyLogSchema.parse(log);
      await database.dailyLogs.put(validated);
      return validated;
    },

    async remove(id: string): Promise<void> {
      await database.dailyLogs.delete(id);
    },
  };

  const draftRepo = {
    async get(id: string): Promise<Draft | undefined> {
      return database.drafts.get(id);
    },

    async save(id: string, payload: AttackDraftPayload, now = new Date().toISOString()): Promise<Draft> {
      const validated = DraftSchema.parse({
        id,
        kind: 'attack',
        payload: AttackDraftPayloadSchema.parse(payload),
        updatedAt: now,
      });
      await database.drafts.put(validated);
      return validated;
    },

    async remove(id: string): Promise<void> {
      await database.drafts.delete(id);
    },
  };

  const settingsRepo = {
    async get(): Promise<Settings> {
      const existing = await database.settings.get('default');
      if (existing) {
        return SettingsSchema.parse(existing);
      }
      const created = createDefaultSettings();
      await database.settings.put(created);
      return created;
    },

    async save(patch: Partial<Omit<Settings, 'id'>>, now = new Date().toISOString()): Promise<Settings> {
      const current = await this.get();
      const updated = SettingsSchema.parse({
        ...current,
        ...patch,
        id: 'default',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        enabledModules: {
          ...current.enabledModules,
          ...(patch.enabledModules ?? {}),
        },
        updatedAt: now,
      });
      await database.settings.put(updated);
      return updated;
    },
  };

  async function exportAllData(now = new Date().toISOString()): Promise<ExportBundle> {
    const [attacks, intakes, medications, dailyLogs, settings] = await Promise.all([
      database.attacks.orderBy('startAt').reverse().toArray(),
      database.intakes.orderBy('takenAt').reverse().toArray(),
      database.medications.orderBy('name').toArray(),
      database.dailyLogs.orderBy('date').reverse().toArray(),
      settingsRepo.get(),
    ]);

    const updatedSettings = await settingsRepo.save({ lastBackupAt: now }, now);

    return buildExportBundle(
      {
        attacks,
        intakes,
        medications,
        dailyLogs,
        settings: settings ? updatedSettings : null,
      },
      now,
    );
  }

  async function importAllData(
    bundle: ExportBundle,
    mode: 'merge' | 'replace',
  ): Promise<ExportBundle['counts']> {
    const valid = ExportBundleSchema.parse(bundle);

    await database.transaction(
      'rw',
      [
        database.attacks,
        database.intakes,
        database.medications,
        database.dailyLogs,
        database.settings,
      ],
      async () => {
        if (mode === 'replace') {
          await Promise.all([
            database.attacks.clear(),
            database.intakes.clear(),
            database.medications.clear(),
            database.dailyLogs.clear(),
          ]);
        }

        if (valid.data.attacks.length > 0) {
          await database.attacks.bulkPut(valid.data.attacks);
        }
        if (valid.data.medications.length > 0) {
          await database.medications.bulkPut(valid.data.medications);
        }
        if (valid.data.intakes.length > 0) {
          await database.intakes.bulkPut(valid.data.intakes);
        }
        if (valid.data.dailyLogs.length > 0) {
          if (mode === 'merge') {
            for (const log of valid.data.dailyLogs) {
              const existingByDate = await database.dailyLogs
                .where('date')
                .equals(log.date)
                .first();
              if (existingByDate && existingByDate.id !== log.id) {
                await database.dailyLogs.delete(existingByDate.id);
              }
              await database.dailyLogs.put(log);
            }
          } else {
            await database.dailyLogs.bulkPut(valid.data.dailyLogs);
          }
        }
        if (valid.data.settings) {
          await database.settings.put({
            ...valid.data.settings,
            schemaVersion: CURRENT_SCHEMA_VERSION,
          });
        }
      },
    );

    return valid.counts;
  }

  return {
    attackRepo,
    medicationRepo,
    intakeRepo,
    dailyLogRepo,
    draftRepo,
    settingsRepo,
    exportAllData,
    importAllData,
  };
}

const defaultRepos = createRepositories(db);

export const attackRepo = defaultRepos.attackRepo;
export const medicationRepo = defaultRepos.medicationRepo;
export const intakeRepo = defaultRepos.intakeRepo;
export const dailyLogRepo = defaultRepos.dailyLogRepo;
export const draftRepo = defaultRepos.draftRepo;
export const settingsRepo = defaultRepos.settingsRepo;
export const exportAllData = defaultRepos.exportAllData;
export const importAllData = defaultRepos.importAllData;
