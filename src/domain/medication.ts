import { generateUuid, getLocalTimezone } from './attack';
import {
  IntakeSchema,
  MedicationSchema,
  type Intake,
  type Medication,
  type MedicationCategory,
  type ReliefLevel,
} from './types';

export const MEDICATION_CATEGORY_LABELS: Record<MedicationCategory, string> = {
  triptan: 'Triptan',
  ergot: 'Dérivé ergoté',
  opioid: 'Opioïde',
  combination_analgesic: 'Antalgique combiné',
  paracetamol: 'Paracétamol',
  aspirin: 'Aspirine',
  nsaid: 'AINS (ibuprofène, kétoprofène…)',
  preventive: 'Traitement de fond',
  other: 'Autre',
};

export const MEDICATION_CATEGORY_OPTIONS: ReadonlyArray<{
  value: MedicationCategory;
  label: string;
}> = (Object.entries(MEDICATION_CATEGORY_LABELS) as Array<[MedicationCategory, string]>).map(
  ([value, label]) => ({ value, label }),
);

export const RELIEF_LEVEL_LABELS: Record<ReliefLevel, string> = {
  unassessed: 'Non évalué',
  none: 'Aucun',
  partial: 'Partiel',
  complete: 'Complet',
};

export const RELIEF_LEVEL_OPTIONS: ReadonlyArray<{ value: ReliefLevel; label: string }> = [
  { value: 'unassessed', label: 'Non évalué' },
  { value: 'none', label: 'Aucun' },
  { value: 'partial', label: 'Partiel' },
  { value: 'complete', label: 'Complet' },
];

export interface CreateMedicationInput {
  name: string;
  category: MedicationCategory;
  now?: string;
  id?: string;
}

export function createMedication(input: CreateMedicationInput): Medication {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Veuillez saisir le nom du médicament.');
  }
  const timestamp = input.now ?? new Date().toISOString();
  return MedicationSchema.parse({
    id: input.id ?? generateUuid(),
    createdAt: timestamp,
    updatedAt: timestamp,
    name: trimmedName,
    category: input.category,
    archived: false,
  });
}

export interface CreateIntakeInput {
  medicationId: string;
  attackId?: string | null;
  takenAt?: string;
  timezone?: string;
  dose?: string;
  relief2h?: ReliefLevel;
  relief24h?: ReliefLevel;
  sideEffects?: string;
  now?: string;
  id?: string;
}

export function createIntake(input: CreateIntakeInput): Intake {
  const timestamp = input.now ?? new Date().toISOString();
  return IntakeSchema.parse({
    id: input.id ?? generateUuid(),
    createdAt: timestamp,
    updatedAt: timestamp,
    attackId: input.attackId ?? null,
    medicationId: input.medicationId,
    takenAt: input.takenAt ?? timestamp,
    timezone: input.timezone ?? getLocalTimezone(),
    dose: (input.dose ?? '').trim(),
    relief2h: input.relief2h ?? 'unassessed',
    relief24h: input.relief24h ?? 'unassessed',
    sideEffects: (input.sideEffects ?? '').trim(),
  });
}
