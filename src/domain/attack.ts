import {
  AttackDraftPayloadSchema,
  AttackSchema,
  createDefaultSymptoms,
  type Attack,
  type AttackDraftPayload,
  type PainSide,
  type PainType,
  type SymptomKey,
} from './types';

export const SYMPTOM_LABELS: Record<SymptomKey, string> = {
  nausea: 'Nausées',
  vomiting: 'Vomissements',
  photophobia: 'Sensibilité à la lumière',
  phonophobia: 'Sensibilité au bruit',
  osmophobia: 'Sensibilité aux odeurs',
  vertigo: 'Vertiges',
  neckStiffness: 'Raideur de la nuque',
};

export const PAIN_SIDE_OPTIONS: ReadonlyArray<{ value: PainSide; label: string }> = [
  { value: 'unassessed', label: 'Non évalué' },
  { value: 'unilateral_left', label: 'Gauche' },
  { value: 'unilateral_right', label: 'Droite' },
  { value: 'bilateral', label: 'Les deux côtés' },
  { value: 'alternating', label: 'Alternant' },
];

export const PAIN_TYPE_OPTIONS: ReadonlyArray<{ value: PainType; label: string }> = [
  { value: 'pulsating', label: 'Pulsatile (battements)' },
  { value: 'pressure', label: 'Pression / étau' },
  { value: 'stabbing', label: 'Élancements / coup de poignard' },
];

export const LOCATION_OPTIONS = [
  'Front',
  'Tempe',
  'Autour de l’œil',
  'Arrière du crâne',
  'Nuque',
  'Diffus',
] as const;

export const PRODROME_OPTIONS = [
  'Fatigue inhabituelle',
  'Bâillements répétés',
  'Raideur de la nuque',
  'Irritabilité',
  'Fringales',
  'Difficulté de concentration',
] as const;

export const AURA_OPTIONS = [
  'Visuelle (éclairs, tache, lignes)',
  'Sensitive (fourmillements)',
  'Langage (mots difficiles à trouver)',
] as const;

export const POSTDROME_OPTIONS = [
  'Épuisement',
  'Brouillard mental',
  'Sensibilité résiduelle',
  'Courbatures',
] as const;

export const BASE_TRIGGER_OPTIONS = [
  'Manque de sommeil',
  'Stress',
  'Relâchement du stress',
  'Lumière vive',
  'Bruit',
  'Odeurs fortes',
  'Changement météo',
  'Déshydratation',
  'Repas sauté',
  'Écrans prolongés',
  'Effort physique',
  'Alcool',
] as const;

export const MENSTRUAL_TRIGGER_OPTIONS = [
  'Règles',
  'Période prémenstruelle',
] as const;

export function getAvailableTriggers(menstrualCycleEnabled: boolean): readonly string[] {
  return menstrualCycleEnabled
    ? [...BASE_TRIGGER_OPTIONS, ...MENSTRUAL_TRIGGER_OPTIONS]
    : BASE_TRIGGER_OPTIONS;
}

export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function toLocalDateTimeInput(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalDateTimeInput(localValue: string): string | null {
  if (!localValue.trim()) {
    return null;
  }
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

export interface ExpressAttackInput {
  intensity: number;
  startAt?: string;
  timezone?: string;
  now?: string;
  id?: string;
}

export function createExpressAttack(input: ExpressAttackInput): Attack {
  const now = input.now ?? new Date().toISOString();
  const startAt = input.startAt ?? now;
  return AttackSchema.parse({
    id: input.id ?? generateUuid(),
    createdAt: now,
    updatedAt: now,
    startAt,
    endAt: null,
    timezone: input.timezone ?? getLocalTimezone(),
    intensitySamples: [{ at: startAt, level: input.intensity }],
  });
}

export function createEmptyDraftPayload(now?: string, timezone?: string): AttackDraftPayload {
  const timestamp = now ?? new Date().toISOString();
  return AttackDraftPayloadSchema.parse({
    intensity: 5,
    startAt: timestamp,
    endAt: null,
    timezone: timezone ?? getLocalTimezone(),
    locations: [],
    painSide: 'unassessed',
    painTypes: [],
    aggravatedByActivity: 'unassessed',
    symptoms: createDefaultSymptoms(),
    prodrome: [],
    aura: [],
    postdrome: [],
    triggers: [],
    impact: {
      missedWorkOrStudy: 'unassessed',
      reducedActivity: 'unassessed',
    },
    notes: '',
  });
}

export function draftPayloadFromAttack(attack: Attack): AttackDraftPayload {
  const latestSample = attack.intensitySamples[attack.intensitySamples.length - 1];
  return AttackDraftPayloadSchema.parse({
    intensity: latestSample?.level ?? 5,
    startAt: attack.startAt,
    endAt: attack.endAt,
    timezone: attack.timezone,
    locations: attack.locations,
    painSide: attack.painSide,
    painTypes: attack.painTypes,
    aggravatedByActivity: attack.aggravatedByActivity,
    symptoms: attack.symptoms,
    prodrome: attack.prodrome,
    aura: attack.aura,
    postdrome: attack.postdrome,
    triggers: attack.triggers,
    impact: attack.impact,
    notes: attack.notes,
  });
}

export function buildAttackFromDraft(
  payload: AttackDraftPayload,
  existing?: Attack,
  now?: string,
  id?: string,
): Attack {
  const validPayload = AttackDraftPayloadSchema.parse(payload);
  const timestamp = now ?? new Date().toISOString();

  if (validPayload.endAt !== null) {
    const startMs = Date.parse(validPayload.startAt);
    const endMs = Date.parse(validPayload.endAt);
    if (endMs < startMs) {
      throw new Error('L’heure de fin doit être postérieure ou égale à l’heure de début.');
    }
  }

  let intensitySamples = [{ at: validPayload.startAt, level: validPayload.intensity }];
  if (existing) {
    const previous = existing.intensitySamples;
    const last = previous[previous.length - 1];
    if (last && last.level === validPayload.intensity) {
      intensitySamples = previous;
    } else {
      intensitySamples = [...previous, { at: timestamp, level: validPayload.intensity }];
    }
  }

  return AttackSchema.parse({
    id: existing?.id ?? id ?? generateUuid(),
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
    startAt: validPayload.startAt,
    endAt: validPayload.endAt,
    timezone: validPayload.timezone,
    intensitySamples,
    locations: validPayload.locations,
    painSide: validPayload.painSide,
    painTypes: validPayload.painTypes,
    aggravatedByActivity: validPayload.aggravatedByActivity,
    symptoms: validPayload.symptoms,
    prodrome: validPayload.prodrome,
    aura: validPayload.aura,
    postdrome: validPayload.postdrome,
    triggers: validPayload.triggers,
    impact: validPayload.impact,
    notes: validPayload.notes.trim(),
  });
}

export function getPeakIntensity(attack: Attack): number {
  let peak = 0;
  for (const sample of attack.intensitySamples) {
    if (sample.level > peak) {
      peak = sample.level;
    }
  }
  return peak;
}

export function getAttackDurationMinutes(attack: Attack): number | null {
  if (!attack.endAt) {
    return null;
  }
  const diffMs = Date.parse(attack.endAt) - Date.parse(attack.startAt);
  if (Number.isNaN(diffMs) || diffMs < 0) {
    return null;
  }
  return Math.round(diffMs / 60_000);
}

export function formatDurationFr(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) {
    return `${mins} min`;
  }
  if (mins === 0) {
    return `${hours} h`;
  }
  return `${hours} h ${String(mins).padStart(2, '0')}`;
}

export function countPresentSymptoms(attack: Attack): number {
  return Object.values(attack.symptoms).filter((value) => value === 'present').length;
}
