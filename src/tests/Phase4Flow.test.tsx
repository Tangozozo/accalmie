import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { db } from '../data/db';
import { attackRepo } from '../data/repositories';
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

describe('Phase 4 — Rapport médecin et réglages (import / sauvegarde chiffrée)', () => {
  it('affiche le rapport médecin avec sélecteur de période et mention sans diagnostic', async () => {
    const nowIso = new Date().toISOString();
    await attackRepo.save(createExpressAttack({ intensity: 7, startAt: nowIso, now: nowIso }));

    render(
      <MemoryRouter initialEntries={['/rapport']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Rapport médecin' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Télécharger en PDF/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimer' })).toBeInTheDocument();
    expect(screen.getByText(/Ne constitue pas un diagnostic médical/i)).toBeInTheDocument();

    const radio90 = screen.getByRole('radio', { name: '90 jours' });
    fireEvent.click(radio90);
    expect(radio90).toHaveAttribute('aria-checked', 'true');
  });

  it('affiche les options de sauvegarde chiffrée, d’import JSON et le lien Rapport dans Réglages', async () => {
    render(
      <MemoryRouter initialEntries={['/reglages']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /Réglages & données/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Rapport médecin \(PDF\)/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Exporter une sauvegarde chiffrée/i }),
    ).toBeDisabled();
    expect(screen.getByText(/Importer une sauvegarde JSON/i)).toBeInTheDocument();
  });
});
