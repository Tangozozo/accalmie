import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { db } from '../data/db';
import { NEW_ATTACK_DRAFT_ID, attackRepo, draftRepo } from '../data/repositories';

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

describe('Phase 1 — Parcours crise, brouillon, historique, urgence', () => {
  it('enregistre une crise en mode express (< 15 s) et conserve le tri-état unassessed', async () => {
    render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    const intensity8 = await screen.findByRole('radio', { name: /Intensité 8 sur 10/i });
    fireEvent.click(intensity8);

    const submit = screen.getByRole('button', { name: /Enregistrer maintenant/i });
    fireEvent.click(submit);

    expect(await screen.findByRole('heading', { name: /Historique des crises/i })).toBeInTheDocument();
    expect(await screen.findByText(/Intensité 8\/10/i)).toBeInTheDocument();

    const stored = await attackRepo.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.symptoms.photophobia).toBe('unassessed');
    expect(stored[0]?.aggravatedByActivity).toBe('unassessed');
    expect(window.localStorage.length).toBe(0);
  });

  it('autosauvegarde un brouillon dans IndexedDB et le restaure sans toucher à localStorage', async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    const intensity9 = await screen.findByRole('radio', { name: /Intensité 9 sur 10/i });
    fireEvent.click(intensity9);

    await waitFor(
      async () => {
        const draft = await draftRepo.get(NEW_ATTACK_DRAFT_ID);
        expect(draft?.payload.intensity).toBe(9);
      },
      { timeout: 1500 },
    );

    expect(window.localStorage.length).toBe(0);
    unmount();

    render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Brouillon local restauré/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Intensité 9 sur 10/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('permet de supprimer une crise puis d’annuler la suppression (undo)', async () => {
    render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('radio', { name: /Intensité 6 sur 10/i }));
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer maintenant/i }));

    expect(await screen.findByText(/Intensité 6\/10/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(await screen.findByText(/Crise supprimée/i)).toBeInTheDocument();
    expect(screen.queryByText(/Intensité 6\/10/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Annuler la suppression/i }));
    expect(await screen.findByText(/Intensité 6\/10/i)).toBeInTheDocument();
  });

  it('masque le module cycle menstruel par défaut dans la fiche crise', async () => {
    render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Compléter la fiche/i }));
    expect(screen.getByRole('button', { name: /Manque de sommeil/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Règles/i })).not.toBeInTheDocument();
  });

  it('permet de modifier une crise existante depuis l’historique', async () => {
    render(
      <MemoryRouter initialEntries={['/crise/nouvelle']}>
        <App />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('radio', { name: /Intensité 4 sur 10/i }));
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer maintenant/i }));

    fireEvent.click(await screen.findByRole('link', { name: /Modifier \/ compléter/i }));
    expect(await screen.findByRole('heading', { name: /Modifier la crise/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Intensité 7 sur 10/i }));
    const [saveBtn] = screen.getAllByRole('button', { name: /Enregistrer les modifications/i });
    expect(saveBtn).toBeDefined();
    if (saveBtn) {
      fireEvent.click(saveBtn);
    }

    expect(await screen.findByText(/Intensité 7\/10/i)).toBeInTheDocument();
  });

  it('affiche les liens d’appel directs 15 et 112 sur l’écran Urgence', async () => {
    render(
      <MemoryRouter initialEntries={['/urgence']}>
        <App />
      </MemoryRouter>,
    );

    const call15 = await screen.findByRole('link', { name: /Appeler le 15/i });
    const call112 = screen.getByRole('link', { name: /Appeler le 112/i });
    expect(call15).toHaveAttribute('href', 'tel:15');
    expect(call112).toHaveAttribute('href', 'tel:112');
  });
});
