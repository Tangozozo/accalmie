import { buildExportBundle } from '../domain/export';
import {
  AttackDraftPayloadSchema,
  AttackSchema,
  CURRENT_SCHEMA_VERSION,
  DraftSchema,
  SettingsSchema,
  type Attack,
  type AttackDraftPayload,
  type Draft,
  type ExportBundle,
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
      database.intakes.toArray(),
      database.medications.toArray(),
      database.dailyLogs.toArray(),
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

  return {
    attackRepo,
    draftRepo,
    settingsRepo,
    exportAllData,
  };
}

const defaultRepos = createRepositories(db);

export const attackRepo = defaultRepos.attackRepo;
export const draftRepo = defaultRepos.draftRepo;
export const settingsRepo = defaultRepos.settingsRepo;
export const exportAllData = defaultRepos.exportAllData;
