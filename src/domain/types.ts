import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 2;

export const TriStateSchema = z.enum(['present', 'absent', 'unassessed']);
export type TriState = z.infer<typeof TriStateSchema>;

export const SYMPTOM_KEYS = [
  'nausea',
  'vomiting',
  'photophobia',
  'phonophobia',
  'osmophobia',
  'vertigo',
  'neckStiffness',
] as const;

export type SymptomKey = (typeof SYMPTOM_KEYS)[number];

export const SymptomsSchema = z.object({
  nausea: TriStateSchema.default('unassessed'),
  vomiting: TriStateSchema.default('unassessed'),
  photophobia: TriStateSchema.default('unassessed'),
  phonophobia: TriStateSchema.default('unassessed'),
  osmophobia: TriStateSchema.default('unassessed'),
  vertigo: TriStateSchema.default('unassessed'),
  neckStiffness: TriStateSchema.default('unassessed'),
});
export type Symptoms = z.infer<typeof SymptomsSchema>;

export function createDefaultSymptoms(): Symptoms {
  return SymptomsSchema.parse({});
}

export const IntensitySampleSchema = z.object({
  at: z.string().datetime(),
  level: z.number().int().min(0).max(10),
});
export type IntensitySample = z.infer<typeof IntensitySampleSchema>;

export const PainTypeSchema = z.enum(['pulsating', 'pressure', 'stabbing']);
export type PainType = z.infer<typeof PainTypeSchema>;

export const PainSideSchema = z.enum([
  'unilateral_left',
  'unilateral_right',
  'bilateral',
  'alternating',
  'unassessed',
]);
export type PainSide = z.infer<typeof PainSideSchema>;

export const MedicationCategorySchema = z.enum([
  'triptan',
  'ergot',
  'opioid',
  'combination_analgesic',
  'paracetamol',
  'aspirin',
  'nsaid',
  'preventive',
  'other',
]);
export type MedicationCategory = z.infer<typeof MedicationCategorySchema>;

export const ReliefLevelSchema = z.enum([
  'none',
  'partial',
  'complete',
  'unassessed',
]);
export type ReliefLevel = z.infer<typeof ReliefLevelSchema>;

export const BaseRecordSchema = z.object({
  id: z.string().uuid(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const AttackSchema = BaseRecordSchema.extend({
  startAt: z.string().datetime(),
  endAt: z.string().datetime().nullable().default(null),
  timezone: z.string().min(1),
  intensitySamples: z.array(IntensitySampleSchema).min(1),
  locations: z.array(z.string()).default([]),
  painSide: PainSideSchema.default('unassessed'),
  painTypes: z.array(PainTypeSchema).default([]),
  aggravatedByActivity: TriStateSchema.default('unassessed'),
  symptoms: SymptomsSchema.default(createDefaultSymptoms),
  prodrome: z.array(z.string()).default([]),
  aura: z.array(z.string()).default([]),
  postdrome: z.array(z.string()).default([]),
  triggers: z.array(z.string()).default([]),
  impact: z
    .object({
      missedWorkOrStudy: TriStateSchema.default('unassessed'),
      reducedActivity: TriStateSchema.default('unassessed'),
    })
    .default({ missedWorkOrStudy: 'unassessed', reducedActivity: 'unassessed' }),
  notes: z.string().default(''),
});
export type Attack = z.infer<typeof AttackSchema>;

export const MedicationSchema = BaseRecordSchema.extend({
  name: z.string().min(1),
  category: MedicationCategorySchema,
  archived: z.boolean().default(false),
});
export type Medication = z.infer<typeof MedicationSchema>;

export const IntakeSchema = BaseRecordSchema.extend({
  attackId: z.string().uuid().nullable().default(null),
  medicationId: z.string().uuid(),
  takenAt: z.string().datetime(),
  timezone: z.string().min(1),
  dose: z.string().default(''),
  relief2h: ReliefLevelSchema.default('unassessed'),
  relief24h: ReliefLevelSchema.default('unassessed'),
  sideEffects: z.string().default(''),
});
export type Intake = z.infer<typeof IntakeSchema>;

export const DailyLogSchema = BaseRecordSchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sleepHours: z.number().min(0).max(24).nullable().default(null),
  sleepQuality: z.number().int().min(1).max(5).nullable().default(null),
  stress: z.number().int().min(1).max(5).nullable().default(null),
  hydration: z.number().int().min(1).max(5).nullable().default(null),
  caffeine: z.number().int().min(0).max(20).nullable().default(null),
  skippedMeal: TriStateSchema.default('unassessed'),
  custom: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), TriStateSchema])).default({}),
});
export type DailyLog = z.infer<typeof DailyLogSchema>;

export const SettingsSchema = z.object({
  id: z.literal('default'),
  schemaVersion: z.number().int().min(1),
  theme: z.enum(['dark', 'dim']).default('dark'),
  reducedVisuals: z.boolean().default(false),
  enabledModules: z
    .object({
      menstrualCycle: z.boolean().default(false),
    })
    .default({ menstrualCycle: false }),
  lastBackupAt: z.string().datetime().nullable().default(null),
  updatedAt: z.string().datetime(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const AttackDraftPayloadSchema = z.object({
  intensity: z.number().int().min(0).max(10),
  startAt: z.string().datetime(),
  endAt: z.string().datetime().nullable().default(null),
  timezone: z.string().min(1),
  locations: z.array(z.string()).default([]),
  painSide: PainSideSchema.default('unassessed'),
  painTypes: z.array(PainTypeSchema).default([]),
  aggravatedByActivity: TriStateSchema.default('unassessed'),
  symptoms: SymptomsSchema.default(createDefaultSymptoms),
  prodrome: z.array(z.string()).default([]),
  aura: z.array(z.string()).default([]),
  postdrome: z.array(z.string()).default([]),
  triggers: z.array(z.string()).default([]),
  impact: z
    .object({
      missedWorkOrStudy: TriStateSchema.default('unassessed'),
      reducedActivity: TriStateSchema.default('unassessed'),
    })
    .default({ missedWorkOrStudy: 'unassessed', reducedActivity: 'unassessed' }),
  notes: z.string().default(''),
});
export type AttackDraftPayload = z.infer<typeof AttackDraftPayloadSchema>;

export const DraftSchema = z.object({
  id: z.string().min(1),
  kind: z.literal('attack'),
  payload: AttackDraftPayloadSchema,
  updatedAt: z.string().datetime(),
});
export type Draft = z.infer<typeof DraftSchema>;

export const ExportBundleSchema = z.object({
  app: z.literal('accalmie'),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string().datetime(),
  counts: z.object({
    attacks: z.number().int().min(0),
    intakes: z.number().int().min(0),
    medications: z.number().int().min(0),
    dailyLogs: z.number().int().min(0),
  }),
  data: z.object({
    attacks: z.array(AttackSchema),
    intakes: z.array(IntakeSchema),
    medications: z.array(MedicationSchema),
    dailyLogs: z.array(DailyLogSchema),
    settings: SettingsSchema.nullable(),
  }),
});
export type ExportBundle = z.infer<typeof ExportBundleSchema>;
