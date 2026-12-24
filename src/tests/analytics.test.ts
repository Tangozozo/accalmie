import { describe, expect, it } from 'vitest';
import {
  buildMonthlySeries,
  computeBenchmarks30d,
  computePeriodSummary,
  getWindowDateBounds,
} from '../domain/analytics';
import { createExpressAttack } from '../domain/attack';
import { shiftDateKey } from '../domain/calendar';
import { mergeDailyLog } from '../domain/dailyLog';
import { createIntake, createMedication } from '../domain/medication';
import type { Attack, Intake } from '../domain/types';

function makeAttackOnDay(dateKey: string, intensity = 6): Attack {
  return createExpressAttack({
    intensity,
    startAt: `${dateKey}T12:00:00.000Z`,
    timezone: 'UTC',
    now: `${dateKey}T12:00:00.000Z`,
  });
}

function makeIntakesOnDistinctDays(
  medicationId: string,
  referenceDateKey: string,
  count: number,
): Intake[] {
  const list: Intake[] = [];
  for (let i = 0; i < count; i += 1) {
    const day = shiftDateKey(referenceDateKey, -i);
    list.push(
      createIntake({
        medicationId,
        takenAt: `${day}T10:00:00.000Z`,
        timezone: 'UTC',
        now: `${day}T10:00:00.000Z`,
      }),
    );
  }
  return list;
}

describe('domain/analytics — bornes exactes (9/10, 14/15, 29/30 j)', () => {
  const ref = '2026-12-24';

  it('applique la fenêtre exacte de 30 jours : J-29 inclus, J-30 exclu', () => {
    const bounds = getWindowDateBounds(ref, 30);
    const day29 = shiftDateKey(ref, -29); // inclus (30e jour)
    const day30 = shiftDateKey(ref, -30); // exclu (31e jour)

    expect(bounds.startKey).toBe(day29);
    expect(bounds.endKey).toBe(ref);

    const resInside = computeBenchmarks30d({
      attacks: [makeAttackOnDay(day29)],
      intakes: [],
      medications: [],
      referenceDateKey: ref,
    });
    expect(resInside.attackDays.count).toBe(1);

    const resOutside = computeBenchmarks30d({
      attacks: [makeAttackOnDay(day30)],
      intakes: [],
      medications: [],
      referenceDateKey: ref,
    });
    expect(resOutside.attackDays.count).toBe(0);
  });

  it('teste la borne exacte 9 / 10 jours pour les prises aiguës spécifiques (triptan)', () => {
    const triptan = createMedication({ name: 'Sumatriptan', category: 'triptan' });

    const at9 = computeBenchmarks30d({
      attacks: [],
      intakes: makeIntakesOnDistinctDays(triptan.id, ref, 9),
      medications: [triptan],
      referenceDateKey: ref,
    });
    expect(at9.specificAcuteDays.count).toBe(9);
    expect(at9.specificAcuteDays.reached).toBe(false);

    const at10 = computeBenchmarks30d({
      attacks: [],
      intakes: makeIntakesOnDistinctDays(triptan.id, ref, 10),
      medications: [triptan],
      referenceDateKey: ref,
    });
    expect(at10.specificAcuteDays.count).toBe(10);
    expect(at10.specificAcuteDays.reached).toBe(true);
  });

  it('teste la borne exacte 14 / 15 jours pour les jours avec crise et antalgiques simples', () => {
    const paracetamol = createMedication({ name: 'Paracétamol', category: 'paracetamol' });

    const attacks14 = Array.from({ length: 14 }, (_, i) =>
      makeAttackOnDay(shiftDateKey(ref, -i)),
    );
    const attacks15 = Array.from({ length: 15 }, (_, i) =>
      makeAttackOnDay(shiftDateKey(ref, -i)),
    );

    const res14 = computeBenchmarks30d({
      attacks: attacks14,
      intakes: makeIntakesOnDistinctDays(paracetamol.id, ref, 14),
      medications: [paracetamol],
      referenceDateKey: ref,
    });
    expect(res14.attackDays.count).toBe(14);
    expect(res14.attackDays.reached).toBe(false);
    expect(res14.simpleAnalgesicDays.count).toBe(14);
    expect(res14.simpleAnalgesicDays.reached).toBe(false);

    const res15 = computeBenchmarks30d({
      attacks: attacks15,
      intakes: makeIntakesOnDistinctDays(paracetamol.id, ref, 15),
      medications: [paracetamol],
      referenceDateKey: ref,
    });
    expect(res15.attackDays.count).toBe(15);
    expect(res15.attackDays.reached).toBe(true);
    expect(res15.simpleAnalgesicDays.count).toBe(15);
    expect(res15.simpleAnalgesicDays.reached).toBe(true);
  });

  it('exclut les symptômes unassessed et les champs null du journal des moyennes', () => {
    const a1: Attack = {
      ...makeAttackOnDay('2026-12-22', 8),
      symptoms: {
        nausea: 'present',
        vomiting: 'unassessed',
        photophobia: 'present',
        phonophobia: 'unassessed',
        osmophobia: 'unassessed',
        vertigo: 'unassessed',
        neckStiffness: 'unassessed',
      },
      triggers: ['Stress'],
    };
    const a2: Attack = {
      ...makeAttackOnDay('2026-12-23', 4),
      symptoms: {
        nausea: 'absent',
        vomiting: 'unassessed',
        photophobia: 'unassessed',
        phonophobia: 'unassessed',
        osmophobia: 'unassessed',
        vertigo: 'unassessed',
        neckStiffness: 'unassessed',
      },
      triggers: ['Stress', 'Manque de sommeil'],
    };

    const logs = [
      mergeDailyLog(undefined, '2026-12-22', { sleepHours: 5 }),
      mergeDailyLog(undefined, '2026-12-23', { sleepHours: null }), // ignoré
      mergeDailyLog(undefined, '2026-12-24', { sleepHours: 8 }),
    ];

    const summary = computePeriodSummary({
      attacks: [a1, a2],
      dailyLogs: logs,
      period: '30d',
      referenceDateKey: ref,
    });

    const nauseaStat = summary.symptomStats.find((s) => s.key === 'nausea');
    const photoStat = summary.symptomStats.find((s) => s.key === 'photophobia');
    const vomitStat = summary.symptomStats.find((s) => s.key === 'vomiting');

    expect(nauseaStat?.evaluated).toBe(2);
    expect(nauseaStat?.presentRatePercent).toBe(50);
    // photophobia : 1 present, 1 unassessed -> 100 % sur 1 crise évaluée (jamais 50 %)
    expect(photoStat?.evaluated).toBe(1);
    expect(photoStat?.presentRatePercent).toBe(100);
    expect(vomitStat?.presentRatePercent).toBeNull();

    expect(summary.associatedTriggers[0]?.trigger).toBe('Stress');
    expect(summary.associatedTriggers[0]?.sharePercent).toBe(100);

    expect(summary.sleepAssociation.daysWithAttackCount).toBe(1);
    expect(summary.sleepAssociation.avgSleepWithAttack).toBe(5);
    expect(summary.sleepAssociation.daysWithoutAttackCount).toBe(1);
    expect(summary.sleepAssociation.avgSleepWithoutAttack).toBe(8);
  });

  it('construit une série mensuelle sur 6 mois', () => {
    const series = buildMonthlySeries([makeAttackOnDay('2026-12-24', 7)], ref, 6);
    expect(series).toHaveLength(6);
    expect(series[5]?.monthKey).toBe('2026-12');
    expect(series[5]?.attackDays).toBe(1);
    expect(series[5]?.avgIntensity).toBe(7);
  });
});
