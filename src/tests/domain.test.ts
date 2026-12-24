import { describe, expect, it } from 'vitest';
import {
  AttackSchema,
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
