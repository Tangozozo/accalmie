import { describe, expect, it } from 'vitest';
import { createExpressAttack } from '../domain/attack';
import {
  buildDaySummaries,
  buildMonthGrid,
  countUniqueAttackDays,
  filterAttacks,
  getAttackTouchedDateKeys,
  shiftDateKey,
} from '../domain/calendar';
import { createEmptyDailyLog, mergeDailyLog } from '../domain/dailyLog';
import { createIntake, createMedication } from '../domain/medication';

describe('domain/calendar (règles de dates)', () => {
  it('compte une crise passant minuit sur chaque jour touché dans son fuseau', () => {
    const attack = {
      ...createExpressAttack({
        intensity: 8,
        startAt: '2026-12-23T22:30:00.000Z', // 23:30 Europe/Paris
        timezone: 'Europe/Paris',
        now: '2026-12-23T22:30:00.000Z',
      }),
      endAt: '2026-12-24T01:30:00.000Z', // 02:30 Europe/Paris le lendemain
    };

    expect(getAttackTouchedDateKeys(attack)).toEqual(['2026-12-23', '2026-12-24']);
    expect(countUniqueAttackDays([attack])).toBe(2);
  });

  it('compte deux crises le même jour comme un seul jour avec crise', () => {
    const morning = createExpressAttack({
      intensity: 5,
      startAt: '2026-12-24T07:00:00.000Z',
      timezone: 'Europe/Paris',
      now: '2026-12-24T07:00:00.000Z',
    });
    const evening = createExpressAttack({
      intensity: 9,
      startAt: '2026-12-24T19:00:00.000Z',
      timezone: 'Europe/Paris',
      now: '2026-12-24T19:00:00.000Z',
    });

    expect(countUniqueAttackDays([morning, evening])).toBe(1);
    const summaries = buildDaySummaries({
      attacks: [morning, evening],
      intakes: [],
      dailyLogs: [],
    });
    expect(summaries['2026-12-24']?.attacks).toHaveLength(2);
    expect(summaries['2026-12-24']?.peakIntensity).toBe(9);
  });

  it('construit une grille mensuelle complète et gère les années bissextiles', () => {
    const feb2024 = buildMonthGrid(2024, 1); // Février 2024 (29 jours)
    const inMonth = feb2024.filter((c) => c.inCurrentMonth);
    expect(inMonth).toHaveLength(29);
    expect(feb2024.length % 7).toBe(0);
    expect(shiftDateKey('2024-02-28', 1)).toBe('2024-02-29');
    expect(shiftDateKey('2024-02-29', 1)).toBe('2024-03-01');
  });

  it('filtre l’historique par mois, intensité minimale et présence de prise', () => {
    const med = createMedication({ name: 'Sumatriptan', category: 'triptan' });
    const a1 = createExpressAttack({
      intensity: 4,
      startAt: '2026-11-10T10:00:00.000Z',
      timezone: 'Europe/Paris',
    });
    const a2 = createExpressAttack({
      intensity: 8,
      startAt: '2026-12-10T10:00:00.000Z',
      timezone: 'Europe/Paris',
    });
    const intake = createIntake({
      medicationId: med.id,
      attackId: a2.id,
      takenAt: '2026-12-10T10:15:00.000Z',
      timezone: 'Europe/Paris',
    });

    expect(filterAttacks([a1, a2], [intake], { monthPrefix: '2026-12' })).toEqual([a2]);
    expect(filterAttacks([a1, a2], [intake], { minIntensity: 7 })).toEqual([a2]);
    expect(filterAttacks([a1, a2], [intake], { onlyWithIntakes: true })).toEqual([a2]);
  });
});

describe('domain/medication & dailyLog', () => {
  it('initialise le soulagement d’une prise à unassessed par défaut', () => {
    const med = createMedication({ name: 'Ibuprofène', category: 'nsaid' });
    const intake = createIntake({ medicationId: med.id });
    expect(intake.relief2h).toBe('unassessed');
    expect(intake.relief24h).toBe('unassessed');
  });

  it('préserve null et unassessed pour les champs non remplis du journal quotidien', () => {
    const empty = createEmptyDailyLog('2026-12-24');
    expect(empty.sleepHours).toBeNull();
    expect(empty.stress).toBeNull();
    expect(empty.skippedMeal).toBe('unassessed');

    const updated = mergeDailyLog(empty, '2026-12-24', { sleepHours: 7.5 });
    expect(updated.sleepHours).toBe(7.5);
    expect(updated.stress).toBeNull();
    expect(updated.skippedMeal).toBe('unassessed');
  });
});
