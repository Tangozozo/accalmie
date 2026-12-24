import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from '../app/App';

describe('App shell', () => {
  it('affiche les 5 entrées de navigation et le lien Urgence', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accueil' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Calendrier' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'J’ai mal' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Analyses' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Réglages' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Urgence/i })).toBeInTheDocument();
  });

  it('affiche les consignes 15 / 112 sur la page Urgence', () => {
    render(
      <MemoryRouter initialEntries={['/urgence']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Urgence — Appeler le 15 ou le 112/i })).toBeInTheDocument();
  });
});
