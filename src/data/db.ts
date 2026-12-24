import Dexie, { type EntityTable } from 'dexie';
import {
  CURRENT_SCHEMA_VERSION,
  type Attack,
  type DailyLog,
  type Draft,
  type Intake,
  type Medication,
  type Settings,
} from '../domain/types';

export const DEFAULT_DB_NAME = 'accalmie';

export class AccalmieDB extends Dexie {
  attacks!: EntityTable<Attack, 'id'>;
  intakes!: EntityTable<Intake, 'id'>;
  medications!: EntityTable<Medication, 'id'>;
  dailyLogs!: EntityTable<DailyLog, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  drafts!: EntityTable<Draft, 'id'>;

  constructor(name = DEFAULT_DB_NAME) {
    super(name);

    this.version(1).stores({
      attacks: '&id, startAt, endAt, updatedAt',
      intakes: '&id, attackId, medicationId, takenAt, updatedAt',
      medications: '&id, name, category, archived',
      dailyLogs: '&id, &date, updatedAt',
      settings: '&id',
      drafts: '&id, kind, updatedAt',
    });

    this.version(CURRENT_SCHEMA_VERSION)
      .stores({
        attacks: '&id, startAt, endAt, updatedAt',
        intakes: '&id, attackId, medicationId, takenAt, updatedAt',
        medications: '&id, name, category, archived',
        dailyLogs: '&id, &date, updatedAt',
        settings: '&id',
        drafts: '&id, kind, updatedAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table<Partial<Attack>, string>('attacks')
          .toCollection()
          .modify((attack) => {
            if (!attack.painSide) {
              attack.painSide = 'unassessed';
            }
            if (!Array.isArray(attack.prodrome)) {
              attack.prodrome = [];
            }
            if (!Array.isArray(attack.postdrome)) {
              attack.postdrome = [];
            }
          });

        await tx
          .table<Partial<Settings>, string>('settings')
          .toCollection()
          .modify((setting) => {
            setting.schemaVersion = CURRENT_SCHEMA_VERSION;
          });
      });
  }
}

export const db = new AccalmieDB();

export type PersistenceStatus = 'granted' | 'denied' | 'unsupported';

export async function requestPersistentStorage(): Promise<PersistenceStatus> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return 'unsupported';
  }
  try {
    if (typeof navigator.storage.persisted === 'function') {
      const alreadyPersisted = await navigator.storage.persisted();
      if (alreadyPersisted) {
        return 'granted';
      }
    }
    const granted = await navigator.storage.persist();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}
