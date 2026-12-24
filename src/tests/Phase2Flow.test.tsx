import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { db } from '../data/db';
import { attackRepo, dailyLogRepo } from '../data/repositories';
import { createExpressAttack } from '../domain/attack';

beforeEach(async () => {
  await Promise.all([
    db.attacks.clear(),
    db.intakes.clear(),
    db.medications.clear(),
    db.dailyLogs.clear(),
    db.settings.clear(),
    db.drafts.clear(),
  ]);
  window.localStorage.clear();
});

describe('Phase 2 — Médicaments, journal quotidien et calendrier filtrable', () => {
  it('ajoute un médicament, enregistre une prise puis annule sa suppression (undo)', async () => {
    render(
      <MemoryRouter initialEntries={['/medicaments']}>
        <App />
      </MemoryRouter>,
    );

    const nameInput = await screen.findByLabelText('Nom');
    fireEvent.change(nameInput, { target: { value: 'Sumatriptan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByText(/Médicament « Sumatriptan » ajouté/i)).toBeInTheDocument();

    const doseInput = screen.getByLabelText(/Quantité \/ note de prise/i);
    fireEvent.change(doseInput, { target: { value: '1 comprimé' } });
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer la prise/i }));

    expect(await screen.findByText(/Sumatriptan — 1 comprimé/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(await screen.findByText(/Prise supprimée/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Annuler la suppression/i }));
    expect(await screen.findByText(/Sumatriptan — 1 comprimé/i)).toBeInTheDocument();
  });

  it('enregistre un journal quotidien partiel en gardant les autres champs à null/unassessed', async () => {
    render(
      <MemoryRouter initialEntries={['/journal/2026-12-24']}>
        <App />
      </MemoryRouter>,
    );

    const sleepInput = await screen.findByLabelText(/Heures de sommeil/i);
    fireEvent.change(sleepInput, { target: { value: '7.5' } });
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer le journal du jour/i }));

    expect(await screen.findByText(/Journal enregistré sur cet appareil/i)).toBeInTheDocument();

    const stored = await dailyLogRepo.getByDate('2026-12-24');
    expect(stored?.sleepHours).toBe(7.5);
    expect(stored?.stress).toBeNull();
    expect(stored?.skippedMeal).toBe('unassessed');
    expect(window.localStorage.length).toBe(0);
  });

  it('filtre l’historique du calendrier par intensité minimale', async () => {
    await attackRepo.save(
      createExpressAttack({
        intensity: 4,
        startAt: '2026-12-20T09:00:00.000Z',
        timezone: 'Europe/Paris',
      }),
    );
    await attackRepo.save(
      createExpressAttack({
        intensity: 8,
        startAt: '2026-12-24T09:00:00.000Z',
        timezone: 'Europe/Paris',
      }),
    );

    render(
      <MemoryRouter initialEntries={['/calendrier']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Intensité 4\/10/i)).toBeInTheDocument();
    expect(screen.getByText(/Intensité 8\/10/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Intensité ≥ 7/i }));
    expect(screen.queryByText(/Intensité 4\/10/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Intensité 8\/10/i)).toBeInTheDocument();
  });
});
