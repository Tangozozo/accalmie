import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  attackDraftKey,
  attackRepo,
  draftRepo,
  intakeRepo,
  medicationRepo,
  settingsRepo,
} from '../../data/repositories';
import {
  AURA_OPTIONS,
  LOCATION_OPTIONS,
  PAIN_SIDE_OPTIONS,
  PAIN_TYPE_OPTIONS,
  POSTDROME_OPTIONS,
  PRODROME_OPTIONS,
  SYMPTOM_LABELS,
  buildAttackFromDraft,
  createEmptyDraftPayload,
  draftPayloadFromAttack,
  fromLocalDateTimeInput,
  getAvailableTriggers,
  toLocalDateTimeInput,
} from '../../domain/attack';
import {
  SYMPTOM_KEYS,
  type Attack,
  type AttackDraftPayload,
  type Intake,
  type Medication,
  type PainSide,
  type PainType,
  type SymptomKey,
  type TriState,
} from '../../domain/types';
import { IntensityPicker } from '../../ui/IntensityPicker';
import { SafeBoundary } from '../../ui/SafeBoundary';
import { TriStateField } from '../../ui/TriStateField';

const HeadPainMap3D = lazy(() =>
  import('../../ui/HeadPainMap3D').then((m) => ({ default: m.HeadPainMap3D })),
);

function toggleInList<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

interface ChipGroupProps {
  legend: string;
  options: readonly string[];
  selected: readonly string[];
  onToggle: (value: string) => void;
}

function ChipGroup({ legend, options, selected, onToggle }: ChipGroupProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-[var(--text-primary)]">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option)}
              className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]/60'
              }`}
            >
              <span aria-hidden="true">{active ? '✓' : '+'}</span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function AttackFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const draftKey = attackDraftKey(id);

  const [payload, setPayload] = useState<AttackDraftPayload>(() => createEmptyDraftPayload());
  const [existingAttack, setExistingAttack] = useState<Attack | undefined>(undefined);
  const [linkedIntakes, setLinkedIntakes] = useState<Intake[]>([]);
  const [medNames, setMedNames] = useState<Record<string, string>>({});
  const [showDetails, setShowDetails] = useState<boolean>(isEditing);
  const [menstrualEnabled, setMenstrualEnabled] = useState<boolean>(false);
  const [reducedVisuals, setReducedVisuals] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [draftRestored, setDraftRestored] = useState<boolean>(false);
  const [draftStatus, setDraftStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const dirtyRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    dirtyRef.current = false;

    async function loadInitial() {
      setLoading(true);
      setNotFound(false);
      setDraftRestored(false);
      setErrorMessage('');

      const [settings, savedDraft, savedAttack, attackIntakes, allMeds] = await Promise.all([
        settingsRepo.get(),
        draftRepo.get(draftKey),
        id ? attackRepo.getById(id) : Promise.resolve(undefined),
        id ? intakeRepo.listByAttack(id) : Promise.resolve([]),
        id ? medicationRepo.list(true) : Promise.resolve([]),
      ]);

      if (cancelled) return;

      setMenstrualEnabled(settings.enabledModules.menstrualCycle);
      setReducedVisuals(settings.reducedVisuals);
      setLinkedIntakes(attackIntakes);
      setMedNames(Object.fromEntries(allMeds.map((m: Medication) => [m.id, m.name])));

      if (id && !savedAttack) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setExistingAttack(savedAttack);

      if (savedDraft) {
        setPayload(savedDraft.payload);
        setDraftRestored(true);
        setShowDetails(true);
      } else if (savedAttack) {
        setPayload(draftPayloadFromAttack(savedAttack));
        setShowDetails(true);
      } else {
        setPayload(createEmptyDraftPayload());
        setShowDetails(false);
      }

      setLoading(false);
    }

    void loadInitial();

    function onVisualsChanged(e: Event) {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setReducedVisuals(detail);
      }
    }
    window.addEventListener('accalmie:reduced-visuals', onVisualsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('accalmie:reduced-visuals', onVisualsChanged);
    };
  }, [draftKey, id]);

  useEffect(() => {
    if (loading || notFound || !dirtyRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void draftRepo.save(draftKey, payload).then(() => {
        setDraftStatus('Brouillon enregistré sur cet appareil');
      });
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [draftKey, loading, notFound, payload]);

  function updatePayload(updater: (prev: AttackDraftPayload) => AttackDraftPayload) {
    dirtyRef.current = true;
    setErrorMessage('');
    setPayload(updater);
  }

  function handleSymptomChange(key: SymptomKey, value: TriState) {
    updatePayload((prev) => ({
      ...prev,
      symptoms: {
        ...prev.symptoms,
        [key]: value,
      },
    }));
  }

  function handleSelect3DZone(location: string, sideHint?: 'left' | 'right') {
    updatePayload((prev) => {
      const nextLocations = toggleInList(prev.locations, location);
      let nextPainSide = prev.painSide;
      if (sideHint && nextLocations.includes(location)) {
        if (sideHint === 'left') {
          nextPainSide =
            prev.painSide === 'unilateral_right' || prev.painSide === 'bilateral'
              ? 'bilateral'
              : 'unilateral_left';
        } else {
          nextPainSide =
            prev.painSide === 'unilateral_left' || prev.painSide === 'bilateral'
              ? 'bilateral'
              : 'unilateral_right';
        }
      }
      return {
        ...prev,
        locations: nextLocations,
        painSide: nextPainSide,
      };
    });
  }

  async function handleClearDraft() {
    await draftRepo.remove(draftKey);
    dirtyRef.current = false;
    setDraftRestored(false);
    setDraftStatus('');
    if (existingAttack) {
      setPayload(draftPayloadFromAttack(existingAttack));
    } else {
      setPayload(createEmptyDraftPayload());
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage('');

    try {
      const attack = buildAttackFromDraft(payload, existingAttack);
      await attackRepo.save(attack);
      await draftRepo.remove(draftKey);
      dirtyRef.current = false;
      navigate('/calendrier', {
        state: {
          feedback: isEditing ? 'Crise mise à jour.' : 'Crise enregistrée hors ligne.',
        },
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Impossible d’enregistrer la crise.',
      );
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <p className="text-sm text-[var(--text-secondary)]">Chargement de la fiche…</p>
      </section>
    );
  }

  if (notFound) {
    return (
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Crise introuvable</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Cette crise a peut-être été supprimée de cet appareil.
        </p>
        <Link
          to="/calendrier"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)]"
        >
          Retour à l’historique
        </Link>
      </section>
    );
  }

  const triggerOptions = getAvailableTriggers(menstrualEnabled);

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                {isEditing ? 'Modifier la crise' : 'Noter une crise'}
              </h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Mode express : choisissez l’intensité et enregistrez. Vous pourrez compléter plus
                tard.
              </p>
            </div>
            {draftStatus && (
              <span className="text-xs text-[var(--text-secondary)]" role="status">
                {draftStatus}
              </span>
            )}
          </div>

          {draftRestored && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
              <span>Brouillon local restauré depuis cet appareil.</span>
              <button
                type="button"
                onClick={handleClearDraft}
                className="min-h-12 rounded-lg px-3 text-xs font-semibold text-[var(--accent)] underline"
              >
                Effacer le brouillon
              </button>
            </div>
          )}

          <IntensityPicker
            value={payload.intensity}
            onChange={(intensity) => updatePayload((prev) => ({ ...prev, intensity }))}
          />

          <SafeBoundary
            fallback={
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/80 p-4 text-xs text-[var(--text-secondary)]">
                Aperçu 3D indisponible hors ligne avant mise en cache — utilisez les boutons de
                localisation dans les détails.
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/80 p-4 text-xs text-[var(--text-secondary)]">
                  Chargement de la carte 3D…
                </div>
              }
            >
              <HeadPainMap3D
                locations={payload.locations}
                painSide={payload.painSide}
                intensity={payload.intensity}
                disabled={reducedVisuals}
                onSelectZone={handleSelect3DZone}
              />
            </Suspense>
          </SafeBoundary>

          {payload.locations.length > 0 && (
            <p className="text-xs text-[var(--accent)]">
              Zones pointées : {payload.locations.join(', ')}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[var(--text-primary)]">Heure de début</span>
              <input
                type="datetime-local"
                value={toLocalDateTimeInput(payload.startAt)}
                onChange={(e) => {
                  const iso = fromLocalDateTimeInput(e.target.value);
                  if (iso) {
                    updatePayload((prev) => ({ ...prev, startAt: iso }));
                  }
                }}
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
              />
            </label>

            <div className="space-y-1.5">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Heure de fin (optionnel)
                </span>
                <input
                  type="datetime-local"
                  value={payload.endAt ? toLocalDateTimeInput(payload.endAt) : ''}
                  onChange={(e) => {
                    const iso = fromLocalDateTimeInput(e.target.value);
                    updatePayload((prev) => ({ ...prev, endAt: iso }));
                  }}
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updatePayload((prev) => ({ ...prev, endAt: new Date().toISOString() }))
                  }
                  className="min-h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                >
                  Terminée maintenant
                </button>
                {payload.endAt && (
                  <button
                    type="button"
                    onClick={() => updatePayload((prev) => ({ ...prev, endAt: null }))}
                    className="min-h-12 rounded-xl border border-[var(--border-subtle)] px-3 text-xs text-[var(--text-secondary)]"
                  >
                    Effacer
                  </button>
                )}
              </div>
            </div>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm font-medium text-[var(--accent)]"
            >
              {errorMessage}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="min-h-14 flex-1 rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {saving
                ? 'Enregistrement…'
                : isEditing
                  ? 'Enregistrer les modifications'
                  : 'Enregistrer maintenant'}
            </button>
            <button
              type="button"
              aria-expanded={showDetails}
              onClick={() => setShowDetails((prev) => !prev)}
              className="min-h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 text-sm font-semibold text-[var(--text-primary)]"
            >
              {showDetails ? 'Masquer les détails' : 'Compléter la fiche'}
            </button>
          </div>
        </section>

        {showDetails && (
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Détails de la crise (optionnels)
            </h2>

            <ChipGroup
              legend="Localisation de la douleur"
              options={LOCATION_OPTIONS}
              selected={payload.locations}
              onToggle={(loc) =>
                updatePayload((prev) => ({
                  ...prev,
                  locations: toggleInList(prev.locations, loc),
                }))
              }
            />

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-[var(--text-primary)]">
                Côté de la douleur
              </legend>
              <div role="radiogroup" aria-label="Côté de la douleur" className="flex flex-wrap gap-2">
                {PAIN_SIDE_OPTIONS.map((option) => {
                  const active = payload.painSide === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        updatePayload((prev) => ({ ...prev, painSide: option.value as PainSide }))
                      }
                      className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <span aria-hidden="true">{active ? '✓' : '○'}</span>
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-[var(--text-primary)]">
                Type de douleur
              </legend>
              <div className="flex flex-wrap gap-2">
                {PAIN_TYPE_OPTIONS.map((option) => {
                  const active = payload.painTypes.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updatePayload((prev) => ({
                          ...prev,
                          painTypes: toggleInList<PainType>(prev.painTypes, option.value),
                        }))
                      }
                      className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <span aria-hidden="true">{active ? '✓' : '+'}</span>
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <TriStateField
              label="Aggravée par l’effort physique habituel (marcher, monter des escaliers)"
              value={payload.aggravatedByActivity}
              onChange={(aggravatedByActivity) =>
                updatePayload((prev) => ({ ...prev, aggravatedByActivity }))
              }
            />

            <div className="space-y-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Symptômes associés
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Chaque symptôme reste « Non évalué » tant que vous ne répondez pas Oui ou Non.
                </p>
              </div>
              <div className="space-y-2.5">
                {SYMPTOM_KEYS.map((key) => (
                  <TriStateField
                    key={key}
                    label={SYMPTOM_LABELS[key]}
                    value={payload.symptoms[key]}
                    onChange={(val) => handleSymptomChange(key, val)}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">Phases</h3>
              <ChipGroup
                legend="Prodrome (signes avant la douleur)"
                options={PRODROME_OPTIONS}
                selected={payload.prodrome}
                onToggle={(item) =>
                  updatePayload((prev) => ({
                    ...prev,
                    prodrome: toggleInList(prev.prodrome, item),
                  }))
                }
              />
              <ChipGroup
                legend="Aura (troubles visuels, sensitifs ou du langage)"
                options={AURA_OPTIONS}
                selected={payload.aura}
                onToggle={(item) =>
                  updatePayload((prev) => ({
                    ...prev,
                    aura: toggleInList(prev.aura, item),
                  }))
                }
              />
              <ChipGroup
                legend="Postdrome (après la douleur)"
                options={POSTDROME_OPTIONS}
                selected={payload.postdrome}
                onToggle={(item) =>
                  updatePayload((prev) => ({
                    ...prev,
                    postdrome: toggleInList(prev.postdrome, item),
                  }))
                }
              />
            </div>

            <ChipGroup
              legend="Déclencheurs possibles (associés, sans certitude de cause)"
              options={triggerOptions}
              selected={payload.triggers}
              onToggle={(item) =>
                updatePayload((prev) => ({
                  ...prev,
                  triggers: toggleInList(prev.triggers, item),
                }))
              }
            />

            <div className="space-y-2.5">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">Impact</h3>
              <TriStateField
                label="Travail ou études manqués"
                value={payload.impact.missedWorkOrStudy}
                onChange={(missedWorkOrStudy) =>
                  updatePayload((prev) => ({
                    ...prev,
                    impact: { ...prev.impact, missedWorkOrStudy },
                  }))
                }
              />
              <TriStateField
                label="Activités quotidiennes réduites"
                value={payload.impact.reducedActivity}
                onChange={(reducedActivity) =>
                  updatePayload((prev) => ({
                    ...prev,
                    impact: { ...prev.impact, reducedActivity },
                  }))
                }
              />
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[var(--text-primary)]">Notes libres</span>
              <textarea
                rows={3}
                value={payload.notes}
                onChange={(e) => updatePayload((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Contexte, ressenti, détail utile pour votre prochain rendez-vous…"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="min-h-14 w-full rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {saving
                ? 'Enregistrement…'
                : isEditing
                  ? 'Enregistrer les modifications'
                  : 'Enregistrer la crise'}
            </button>
          </section>
        )}
      </form>

      {isEditing && id && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Prises liées à cette crise ({linkedIntakes.length})
            </h2>
            <Link
              to={`/medicaments?attackId=${id}`}
              className="inline-flex min-h-12 items-center rounded-xl border border-[var(--accent)]/60 bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--accent)]"
            >
              Ajouter une prise
            </Link>
          </div>
          {linkedIntakes.length > 0 && (
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              {linkedIntakes.map((intake) => (
                <li key={intake.id}>
                  {medNames[intake.medicationId] ?? 'Médicament'}
                  {intake.dose ? ` — ${intake.dose}` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Link
        to="/urgence"
        className="flex min-h-12 items-center justify-center rounded-xl border border-[var(--emergency)]/60 bg-[var(--emergency-bg)] px-4 text-sm font-semibold text-[var(--emergency)]"
      >
        Signes d’alerte — quand appeler le 15 ou le 112
      </Link>
    </div>
  );
}
