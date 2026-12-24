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

describe('Phase 3 — Écran Analyses', () => {
  it('affiche les repères factuels, les associations et respecte le changement de période sans diagnostic', async () => {
    const nowIso = new Date().toISOString();
    await attackRepo.save({
      ...createExpressAttack({
        intensity: 7,
        startAt: nowIso,
        now: nowIso,
      }),
      triggers: ['Manque de sommeil'],
    });

    render(
      <MemoryRouter initialEntries={['/analyses']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Analyses' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Repères sur 30 jours glissants/i)).toBeInTheDocument();
    expect(screen.getByText(/Associé à : Manque de sommeil/i)).toBeInTheDocument();
    expect(screen.getByText(/ne constitue pas un diagnostic/i)).toBeInTheDocument();

    const radio90 = screen.getByRole('radio', { name: '90 jours' });
    fireEvent.click(radio90);
    expect(radio90).toHaveAttribute('aria-checked', 'true');
  });
});
