import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { db } from '../data/db';
import { settingsRepo } from '../data/repositories';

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

describe('Refonte 3D — Fallback WebGL et Mode repos visuel', () => {
  it('bascule proprement sur le fallback 3D quand WebGL est indisponible sur la fiche crise', async () => {
    render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(/Aperçu 3D non disponible sur cet appareil/i, undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
  });

  it('permet d’activer le Mode repos visuel (sans 3D) dans Réglages et le persiste dans IndexedDB', async () => {
    render(
      <MemoryRouter initialEntries={['/reglages']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByText(/Stockage local IndexedDB/i);
    const switches = screen.getAllByRole('switch');
    const visualSwitch = switches[0];
    expect(visualSwitch).toBeDefined();
    expect(visualSwitch).toHaveAttribute('aria-checked', 'false');

    if (visualSwitch) {
      fireEvent.click(visualSwitch);
    }

    await waitFor(async () => {
      const updated = await settingsRepo.get();
      expect(updated.reducedVisuals).toBe(true);
    });
  });
});
