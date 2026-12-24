import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccalmieDB, requestPersistentStorage } from '../data/db';
import { NEW_ATTACK_DRAFT_ID, createRepositories } from '../data/repositories';
import { createEmptyDraftPayload, createExpressAttack } from '../domain/attack';
import { mergeDailyLog } from '../domain/dailyLog';
import { createIntake, createMedication } from '../domain/medication';
import { CURRENT_SCHEMA_VERSION } from '../domain/types';

const openedDbs: Dexie[] = [];

function uniqueDbName(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

afterEach(async () => {
  while (openedDbs.length > 0) {
    const instance = openedDbs.pop();
    if (instance) {
      instance.close();
      await Dexie.delete(instance.name);
    }
  }
  vi.restoreAllMocks();
});

describe('data/db & repositories', () => {
  it('enregistre, liste, supprime et restaure (undo) une crise dans IndexedDB', async () => {
    const testDb = new AccalmieDB(uniqueDbName('accalmie-crud'));
    openedDbs.push(testDb);
    const repos = createRepositories(testDb);

    const a1 = createExpressAttack({
      intensity: 5,
      startAt: '2026-12-23T08:00:00.000Z',
      now: '2026-12-23T08:00:00.000Z',
    });
    const a2 = createExpressAttack({
      intensity: 9,
      startAt: '2026-12-24T08:00:00.000Z',
      now: '2026-12-24T08:00:00.000Z',
    });

    await repos.attackRepo.save(a1);
    await repos.attackRepo.save(a2);

    const listed = await repos.attackRepo.list();
    expect(listed.map((a) => a.id)).toEqual([a2.id, a1.id]);

    const removed = await repos.attackRepo.remove(a2.id);
    expect(removed?.id).toBe(a2.id);
    expect((await repos.attackRepo.list()).length).toBe(1);

    if (removed) {
      await repos.attackRepo.restore(removed);
    }
    expect((await repos.attackRepo.list()).length).toBe(2);
  });

  it('stocke et efface les brouillons uniquement dans IndexedDB (drafts)', async () => {
    const testDb = new AccalmieDB(uniqueDbName('accalmie-drafts'));
    openedDbs.push(testDb);
    const repos = createRepositories(testDb);

    const draftPayload = createEmptyDraftPayload('2026-12-24T08:00:00.000Z', 'Europe/Paris');
    draftPayload.intensity = 7;
    draftPayload.notes = 'Brouillon test';

    await repos.draftRepo.save(NEW_ATTACK_DRAFT_ID, draftPayload);

    const loaded = await repos.draftRepo.get(NEW_ATTACK_DRAFT_ID);
    expect(loaded?.payload.intensity).toBe(7);
    expect(loaded?.payload.notes).toBe('Brouillon test');
    expect(window.localStorage.length).toBe(0);

    await repos.draftRepo.remove(NEW_ATTACK_DRAFT_ID);
    expect(await repos.draftRepo.get(NEW_ATTACK_DRAFT_ID)).toBeUndefined();
  });

  it('migre proprement une base v1 vers v2 en initialisant painSide, prodrome et postdrome', async () => {
    const name = uniqueDbName('accalmie-migration');

    // 1. Créer une base v1 avec des données legacy sans painSide / prodrome / postdrome
    const legacyDb = new Dexie(name);
    legacyDb.version(1).stores({
      attacks: '&id, startAt, endAt, updatedAt',
      intakes: '&id, attackId, medicationId, takenAt, updatedAt',
      medications: '&id, name, category, archived',
      dailyLogs: '&id, &date, updatedAt',
      settings: '&id',
      drafts: '&id, kind, updatedAt',
    });

    await legacyDb.open();
    await legacyDb.table('attacks').put({
      id: '44444444-4444-4444-8444-444444444444',
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
      startAt: '2026-12-20T10:00:00.000Z',
      endAt: null,
      timezone: 'Europe/Paris',
      intensitySamples: [{ at: '2026-12-20T10:00:00.000Z', level: 6 }],
      locations: ['Tempe'],
      painTypes: ['pulsating'],
      aggravatedByActivity: 'unassessed',
      symptoms: {
        nausea: 'unassessed',
        vomiting: 'unassessed',
        photophobia: 'present',
        phonophobia: 'unassessed',
        osmophobia: 'unassessed',
        vertigo: 'unassessed',
        neckStiffness: 'unassessed',
      },
      aura: [],
      triggers: [],
      impact: { missedWorkOrStudy: 'unassessed', reducedActivity: 'unassessed' },
      notes: 'Donnée v1',
    });
    await legacyDb.table('settings').put({
      id: 'default',
      schemaVersion: 1,
      theme: 'dark',
      enabledModules: { menstrualCycle: false },
      lastBackupAt: null,
      updatedAt: '2026-12-20T10:00:00.000Z',
    });
    legacyDb.close();

    // 2. Rouvrir avec AccalmieDB (v2) et vérifier la migration
    const migratedDb = new AccalmieDB(name);
    openedDbs.push(migratedDb);
    await migratedDb.open();

    const migratedAttack = await migratedDb.attacks.get('44444444-4444-4444-8444-444444444444');
    expect(migratedAttack).toBeDefined();
    expect(migratedAttack?.painSide).toBe('unassessed');
    expect(migratedAttack?.prodrome).toEqual([]);
    expect(migratedAttack?.postdrome).toEqual([]);
    expect(migratedAttack?.symptoms.photophobia).toBe('present');
    expect(migratedAttack?.symptoms.nausea).toBe('unassessed');

    const migratedSettings = await migratedDb.settings.get('default');
    expect(migratedSettings?.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('exporte toutes les données en JSON avec métadonnées et met à jour lastBackupAt', async () => {
    const testDb = new AccalmieDB(uniqueDbName('accalmie-export'));
    openedDbs.push(testDb);
    const repos = createRepositories(testDb);

    await repos.attackRepo.save(
      createExpressAttack({ intensity: 4, now: '2026-12-24T07:00:00.000Z' }),
    );

    const bundle = await repos.exportAllData('2026-12-24T08:30:00.000Z');
    expect(bundle.app).toBe('accalmie');
    expect(bundle.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(bundle.counts.attacks).toBe(1);
    expect(bundle.data.settings?.lastBackupAt).toBe('2026-12-24T08:30:00.000Z');
  });

  it('persiste médicaments, prises (avec undo) et journal quotidien dans Dexie et l’export JSON', async () => {
    const testDb = new AccalmieDB(uniqueDbName('accalmie-phase2'));
    openedDbs.push(testDb);
    const repos = createRepositories(testDb);

    const med = createMedication({ name: 'Sumatriptan', category: 'triptan' });
    await repos.medicationRepo.save(med);
    expect((await repos.medicationRepo.list()).length).toBe(1);

    const intake = createIntake({ medicationId: med.id, dose: '1 comprimé' });
    await repos.intakeRepo.save(intake);
    const removed = await repos.intakeRepo.remove(intake.id);
    expect((await repos.intakeRepo.list()).length).toBe(0);
    if (removed) {
      await repos.intakeRepo.restore(removed);
    }
    expect((await repos.intakeRepo.list()).length).toBe(1);

    const log = mergeDailyLog(undefined, '2026-12-24', { sleepHours: 8, skippedMeal: 'absent' });
    await repos.dailyLogRepo.save(log);
    const fetchedLog = await repos.dailyLogRepo.getByDate('2026-12-24');
    expect(fetchedLog?.sleepHours).toBe(8);
    expect(fetchedLog?.stress).toBeNull();

    const bundle = await repos.exportAllData('2026-12-24T12:00:00.000Z');
    expect(bundle.counts.medications).toBe(1);
    expect(bundle.counts.intakes).toBe(1);
    expect(bundle.counts.dailyLogs).toBe(1);
  });

  it('importe une sauvegarde JSON en mode merge puis replace dans une transaction Dexie', async () => {
    const sourceDb = new AccalmieDB(uniqueDbName('accalmie-import-src'));
    const targetDb = new AccalmieDB(uniqueDbName('accalmie-import-dst'));
    openedDbs.push(sourceDb, targetDb);
    const source = createRepositories(sourceDb);
    const target = createRepositories(targetDb);

    const a1 = createExpressAttack({ intensity: 5, startAt: '2026-12-20T08:00:00.000Z' });
    const a2 = createExpressAttack({ intensity: 9, startAt: '2026-12-24T08:00:00.000Z' });

    await source.attackRepo.save(a1);
    await target.attackRepo.save(a2);

    const bundle = await source.exportAllData('2026-12-24T10:00:00.000Z');

    await target.importAllData(bundle, 'merge');
    expect((await target.attackRepo.list()).length).toBe(2);

    await target.importAllData(bundle, 'replace');
    const afterReplace = await target.attackRepo.list();
    expect(afterReplace).toHaveLength(1);
    expect(afterReplace[0]?.id).toBe(a1.id);
  });

  it('gère navigator.storage.persist() de manière résiliente', async () => {
    const originalStorage = navigator.storage;

    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        persisted: vi.fn().mockResolvedValue(false),
        persist: vi.fn().mockResolvedValue(true),
      },
    });
    expect(await requestPersistentStorage()).toBe('granted');

    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: undefined,
    });
    expect(await requestPersistentStorage()).toBe('unsupported');

    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: originalStorage,
    });
  });
});
