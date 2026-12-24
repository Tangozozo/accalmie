import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { intakeRepo, medicationRepo } from '../../data/repositories';
import { fromLocalDateTimeInput, toLocalDateTimeInput } from '../../domain/attack';
import {
  MEDICATION_CATEGORY_LABELS,
  MEDICATION_CATEGORY_OPTIONS,
  RELIEF_LEVEL_LABELS,
  RELIEF_LEVEL_OPTIONS,
  createIntake,
  createMedication,
} from '../../domain/medication';
import type { Intake, Medication, MedicationCategory, ReliefLevel } from '../../domain/types';

function formatTakenAt(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function MedicationsPage() {
  const [searchParams] = useSearchParams();
  const linkedAttackId = searchParams.get('attackId');

  const [medications, setMedications] = useState<Medication[]>([]);
  const [intakes, setIntakes] = useState<Intake[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Formulaire nouveau médicament
  const [medName, setMedName] = useState<string>('');
  const [medCategory, setMedCategory] = useState<MedicationCategory>('triptan');
  const [medError, setMedError] = useState<string>('');

  // Formulaire nouvelle prise
  const [selectedMedId, setSelectedMedId] = useState<string>('');
  const [takenAtIso, setTakenAtIso] = useState<string>(() => new Date().toISOString());
  const [dose, setDose] = useState<string>('');
  const [relief2h, setRelief2h] = useState<ReliefLevel>('unassessed');
  const [relief24h, setRelief24h] = useState<ReliefLevel>('unassessed');
  const [sideEffects, setSideEffects] = useState<string>('');

  const [feedback, setFeedback] = useState<string>('');
  const [lastDeletedIntake, setLastDeletedIntake] = useState<Intake | null>(null);

  async function reloadAll() {
    const [allMeds, allIntakes] = await Promise.all([
      medicationRepo.list(true),
      intakeRepo.list(),
    ]);
    setMedications(allMeds);
    setIntakes(allIntakes);
    const activeMeds = allMeds.filter((m) => !m.archived);
    setSelectedMedId((prev) =>
      prev && activeMeds.some((m) => m.id === prev) ? prev : (activeMeds[0]?.id ?? ''),
    );
    setLoading(false);
  }

  useEffect(() => {
    void reloadAll();
  }, []);

  async function handleAddMedication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMedError('');
    try {
      const created = createMedication({ name: medName, category: medCategory });
      await medicationRepo.save(created);
      setMedName('');
      setFeedback(`Médicament « ${created.name} » ajouté.`);
      await reloadAll();
      setSelectedMedId(created.id);
    } catch (error) {
      setMedError(error instanceof Error ? error.message : 'Nom invalide.');
    }
  }

  async function handleToggleArchive(id: string) {
    await medicationRepo.toggleArchive(id);
    await reloadAll();
  }

  async function handleAddIntake(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMedId) return;
    const intake = createIntake({
      medicationId: selectedMedId,
      attackId: linkedAttackId ?? null,
      takenAt: takenAtIso,
      dose,
      relief2h,
      relief24h,
      sideEffects,
    });
    await intakeRepo.save(intake);
    setDose('');
    setRelief2h('unassessed');
    setRelief24h('unassessed');
    setSideEffects('');
    setTakenAtIso(new Date().toISOString());
    setLastDeletedIntake(null);
    setFeedback('Prise enregistrée sur cet appareil.');
    await reloadAll();
  }

  async function handleDeleteIntake(id: string) {
    const removed = await intakeRepo.remove(id);
    if (!removed) return;
    setLastDeletedIntake(removed);
    setFeedback('Prise supprimée.');
    await reloadAll();
  }

  async function handleUndoDelete() {
    if (!lastDeletedIntake) return;
    await intakeRepo.restore(lastDeletedIntake);
    setLastDeletedIntake(null);
    setFeedback('Suppression de la prise annulée.');
    await reloadAll();
  }

  const activeMedications = medications.filter((m) => !m.archived);
  const medById = new Map(medications.map((m) => [m.id, m]));

  return (
    <div className="space-y-4">
      {linkedAttackId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-primary)]">
          <span>La prise enregistrée sera associée à la crise sélectionnée.</span>
          <Link
            to={`/crise/${linkedAttackId}`}
            className="inline-flex min-h-12 items-center text-xs font-semibold text-[var(--accent)] underline"
          >
            Retour à la crise
          </Link>
        </div>
      )}

      {(feedback || lastDeletedIntake) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-primary)]"
        >
          <span>{feedback}</span>
          {lastDeletedIntake && (
            <button
              type="button"
              onClick={handleUndoDelete}
              className="min-h-12 rounded-xl bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-ink)]"
            >
              Annuler la suppression
            </button>
          )}
        </div>
      )}

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Noter une prise</h1>

        {loading ? (
          <p className="text-sm text-[var(--text-secondary)]">Chargement…</p>
        ) : activeMedications.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Ajoutez d’abord un médicament ci-dessous pour enregistrer une prise.
          </p>
        ) : (
          <form onSubmit={handleAddIntake} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">Médicament</span>
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {activeMedications.map((med) => (
                    <option key={med.id} value={med.id}>
                      {med.name} ({MEDICATION_CATEGORY_LABELS[med.category]})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Date et heure de prise
                </span>
                <input
                  type="datetime-local"
                  value={toLocalDateTimeInput(takenAtIso)}
                  onChange={(e) => {
                    const iso = fromLocalDateTimeInput(e.target.value);
                    if (iso) setTakenAtIso(iso);
                  }}
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Quantité / note de prise (optionnel)
                </span>
                <input
                  type="text"
                  value={dose}
                  onChange={(e) => setDose(e.target.value)}
                  placeholder="Ex. 1 comprimé"
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Effets ressentis (optionnel)
                </span>
                <input
                  type="text"
                  value={sideEffects}
                  onChange={(e) => setSideEffects(e.target.value)}
                  placeholder="Ex. somnolence"
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Soulagement à 2 h
                </span>
                <select
                  value={relief2h}
                  onChange={(e) => setRelief2h(e.target.value as ReliefLevel)}
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {RELIEF_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Soulagement à 24 h
                </span>
                <select
                  value={relief24h}
                  onChange={(e) => setRelief24h(e.target.value as ReliefLevel)}
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {RELIEF_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="submit"
              className="min-h-14 w-full rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Enregistrer la prise
            </button>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Mes médicaments</h2>

        <form onSubmit={handleAddMedication} className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-[var(--text-primary)]">Nom</span>
            <input
              type="text"
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              placeholder="Ex. Sumatriptan"
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-[var(--text-primary)]">Catégorie</span>
            <select
              value={medCategory}
              onChange={(e) => setMedCategory(e.target.value as MedicationCategory)}
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
            >
              {MEDICATION_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              className="min-h-12 w-full rounded-xl border border-[var(--accent)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--accent)]"
            >
              Ajouter
            </button>
          </div>
        </form>

        {medError && (
          <p role="alert" className="text-xs font-medium text-[var(--accent)]">
            {medError}
          </p>
        )}

        {medications.length > 0 && (
          <ul className="space-y-2">
            {medications.map((med) => (
              <li
                key={med.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {med.name}
                    {med.archived ? ' (archivé)' : ''}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {MEDICATION_CATEGORY_LABELS[med.category]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(med.id)}
                  className="min-h-12 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)]"
                >
                  {med.archived ? 'Réactiver' : 'Archiver'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Prises récentes</h2>
        {intakes.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">Aucune prise enregistrée.</p>
        ) : (
          <ul className="space-y-2.5">
            {intakes.map((intake) => {
              const med = medById.get(intake.medicationId);
              return (
                <li
                  key={intake.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {med?.name ?? 'Médicament'}
                      {intake.dose ? ` — ${intake.dose}` : ''}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {formatTakenAt(intake.takenAt)} · 2 h : {RELIEF_LEVEL_LABELS[intake.relief2h]}
                      {' · '}24 h : {RELIEF_LEVEL_LABELS[intake.relief24h]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteIntake(intake.id)}
                    className="min-h-12 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Supprimer
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="text-xs text-[var(--text-secondary)]">
        Accalmie enregistre vos prises pour votre suivi personnel. L’application ne recommande aucun
        traitement ni aucune dose.
      </p>
    </div>
  );
}
