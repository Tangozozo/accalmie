import { describe, expect, it } from 'vitest';
import { createExpressAttack } from '../domain/attack';
import { decryptExportBundle, encryptExportBundle } from '../domain/crypto';
import {
  buildExportBundle,
  parseImportJsonText,
  serializeExportBundle,
} from '../domain/export';
import { createIntake, createMedication } from '../domain/medication';
import { buildDoctorReport } from '../domain/report';

describe('domain/report', () => {
  it('génère un rapport médecin factuel sans diagnostic et exclut unassessed du soulagement 2 h', () => {
    const med = createMedication({ name: 'Sumatriptan', category: 'triptan' });
    const attack = createExpressAttack({
      intensity: 8,
      startAt: '2026-12-20T10:00:00.000Z',
      timezone: 'UTC',
      now: '2026-12-20T10:00:00.000Z',
    });
    const intakeEvaluated = createIntake({
      medicationId: med.id,
      attackId: attack.id,
      takenAt: '2026-12-20T10:15:00.000Z',
      timezone: 'UTC',
      relief2h: 'complete',
    });
    const intakeUnassessed = createIntake({
      medicationId: med.id,
      takenAt: '2026-12-21T10:15:00.000Z',
      timezone: 'UTC',
      relief2h: 'unassessed',
    });

    const report = buildDoctorReport({
      attacks: [attack],
      intakes: [intakeEvaluated, intakeUnassessed],
      medications: [med],
      dailyLogs: [],
      period: '30d',
      referenceDateKey: '2026-12-24',
      now: '2026-12-24T12:00:00.000Z',
    });

    expect(report.summary.uniqueAttackDays).toBe(1);
    expect(report.medicationRows).toHaveLength(1);
    expect(report.medicationRows[0]?.intakeCount).toBe(2);
    expect(report.medicationRows[0]?.distinctDays).toBe(2);
    expect(report.medicationRows[0]?.relief2hEvaluated).toBe(1);
    expect(report.medicationRows[0]?.relief2hCompleteOrPartial).toBe(1);
    expect(report.disclaimer).toMatch(/Ne constitue pas un diagnostic médical/i);
  });
});

describe('domain/crypto & import JSON', () => {
  it('chiffre puis déchiffre un bundle JSON avec AES-GCM-256 et rejette un mauvais mot de passe', async () => {
    const attack = createExpressAttack({
      intensity: 7,
      now: '2026-12-24T08:00:00.000Z',
    });
    const bundle = buildExportBundle(
      {
        attacks: [attack],
        intakes: [],
        medications: [],
        dailyLogs: [],
        settings: null,
      },
      '2026-12-24T09:00:00.000Z',
    );

    await expect(encryptExportBundle(bundle, '123')).rejects.toThrow(/au moins 6/i);

    const encrypted = await encryptExportBundle(bundle, 'mon-secret-solide');
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.cipher).toBe('AES-GCM-256');

    const parsed = parseImportJsonText(serializeExportBundle(encrypted));
    expect(parsed.kind).toBe('encrypted');

    const decrypted = await decryptExportBundle(encrypted, 'mon-secret-solide');
    expect(decrypted.counts.attacks).toBe(1);
    expect(decrypted.data.attacks[0]?.id).toBe(attack.id);

    await expect(decryptExportBundle(encrypted, 'mauvais-mot-de-passe')).rejects.toThrow(
      /Mot de passe incorrect/i,
    );
  });

  it('rejette un JSON invalide ou un schéma non reconnu à l’import', () => {
    expect(() => parseImportJsonText('{invalide')).toThrow(/JSON valide/i);
    expect(() => parseImportJsonText('{"foo":"bar"}')).toThrow(/non reconnu/i);
  });
});
