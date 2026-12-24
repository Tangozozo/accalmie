import { describe, expect, it } from 'vitest';
import {
  buildAttackFromDraft,
  createEmptyDraftPayload,
  createExpressAttack,
  formatDurationFr,
  getAttackDurationMinutes,
  getAvailableTriggers,
  getPeakIntensity,
} from '../domain/attack';
import { buildExportBundle, buildExportFilename } from '../domain/export';
import {
  AttackSchema,
  CURRENT_SCHEMA_VERSION,
  DailyLogSchema,
  SettingsSchema,
  SYMPTOM_KEYS,
  createDefaultSymptoms,
} from '../domain/types';

describe('domain/types', () => {
  it('initialise tous les symptômes à unassessed par défaut (jamais absent)', () => {
    const symptoms = createDefaultSymptoms();
    for (const key of SYMPTOM_KEYS) {
      expect(symptoms[key]).toBe('unassessed');
    }
  });

  it('valide une crise minimale en mode express sans perdre le tri-état', () => {
    const parsed = AttackSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-12-24T01:00:00.000Z',
      updatedAt: '2026-12-24T01:00:00.000Z',
      startAt: '2026-12-24T01:00:00.000Z',
      timezone: 'Europe/Paris',
      intensitySamples: [{ at: '2026-12-24T01:00:00.000Z', level: 7 }],
    });

    expect(parsed.endAt).toBeNull();
    expect(parsed.painSide).toBe('unassessed');
    expect(parsed.prodrome).toEqual([]);
    expect(parsed.postdrome).toEqual([]);
    expect(parsed.symptoms.photophobia).toBe('unassessed');
    expect(parsed.aggravatedByActivity).toBe('unassessed');
    expect(parsed.impact.missedWorkOrStudy).toBe('unassessed');
  });

  it('rejette une intensité hors de [0, 10]', () => {
    const res = AttackSchema.safeParse({
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-12-24T01:00:00.000Z',
      updatedAt: '2026-12-24T01:00:00.000Z',
      startAt: '2026-12-24T01:00:00.000Z',
      timezone: 'Europe/Paris',
      intensitySamples: [{ at: '2026-12-24T01:00:00.000Z', level: 11 }],
    });
    expect(res.success).toBe(false);
  });

  it('garde les champs non renseignés du journal à null/unassessed', () => {
    const log = DailyLogSchema.parse({
      id: '22222222-2222-4222-8222-222222222222',
      createdAt: '2026-12-24T01:00:00.000Z',
      updatedAt: '2026-12-24T01:00:00.000Z',
      date: '2026-12-24',
    });
    expect(log.sleepHours).toBeNull();
    expect(log.skippedMeal).toBe('unassessed');
  });

  it('désactive le module cycle menstruel par défaut', () => {
    const settings = SettingsSchema.parse({
      id: 'default',
      schemaVersion: 1,
      updatedAt: '2026-12-24T01:00:00.000Z',
    });
    expect(settings.enabledModules.menstrualCycle).toBe(false);
    expect(settings.theme).toBe('dark');
  });
});

describe('domain/attack & export', () => {
  it('crée une crise express avec fuseau IANA et tri-état unassessed', () => {
    const attack = createExpressAttack({
      intensity: 8,
      startAt: '2026-12-24T08:00:00.000Z',
      timezone: 'Europe/Paris',
      now: '2026-12-24T08:00:00.000Z',
      id: '33333333-3333-4333-8333-333333333333',
    });

    expect(getPeakIntensity(attack)).toBe(8);
    expect(attack.timezone).toBe('Europe/Paris');
    expect(attack.symptoms.nausea).toBe('unassessed');
  });

  it('rejette une heure de fin antérieure à l’heure de début', () => {
    const draft = createEmptyDraftPayload('2026-12-24T10:00:00.000Z', 'Europe/Paris');
    draft.endAt = '2026-12-24T09:00:00.000Z';

    expect(() => buildAttackFromDraft(draft)).toThrow(/postérieure ou égale/i);
  });

  it('calcule la durée et le format FR correctement', () => {
    const draft = createEmptyDraftPayload('2026-12-24T08:00:00.000Z', 'Europe/Paris');
    draft.endAt = '2026-12-24T10:35:00.000Z';
    const attack = buildAttackFromDraft(draft);

    expect(getAttackDurationMinutes(attack)).toBe(155);
    expect(formatDurationFr(155)).toBe('2 h 35');
    expect(formatDurationFr(45)).toBe('45 min');
  });

  it('masque les déclencheurs menstruels quand le module est désactivé', () => {
    expect(getAvailableTriggers(false)).not.toContain('Règles');
    expect(getAvailableTriggers(true)).toContain('Règles');
  });

  it('construit un bundle JSON versionné complet', () => {
    const attack = createExpressAttack({
      intensity: 6,
      now: '2026-12-24T09:00:00.000Z',
    });
    const bundle = buildExportBundle(
      {
        attacks: [attack],
        intakes: [],
        medications: [],
        dailyLogs: [],
        settings: null,
      },
      '2026-12-24T09:30:00.000Z',
    );

    expect(bundle.app).toBe('accalmie');
    expect(bundle.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(bundle.counts.attacks).toBe(1);
    expect(buildExportFilename(bundle.exportedAt)).toBe('accalmie-export-2026-12-24.json');
  });
});
