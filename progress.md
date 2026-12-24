# État du projet — Accalmie

## Phase actuelle
- **Phase 5 (E2E Playwright, WCAG 2.2 AA & GitHub Pages)** : terminée (`npm run verify` vert 47/47 + `npm run test:e2e` vert 4/4).

## Fait
- **Phases 0–4** : socle Vite/React 19/TS/Tailwind v4/Zod/Dexie v2 (migration v1 → v2), saisie express < 15 s, fiche tri-état + brouillon IndexedDB, médicaments/prises + Undo, journal quotidien, calendrier mensuel, analyses aux bornes (`9/10`, `14/15`, `29/30 j`) + Recharts, rapport médecin PDF/print, import JSON + sauvegarde chiffrée AES-GCM-256, PWA `NetworkFirst`, urgence 15/112.
- **Refonte Motion & 3D** : buste anatomique 3D GLSL avec heatmap douleur cliquable, sanctuaire Aurora + respiration 4/6, polish Emil Kowalski (courbes calibrées, pilule glissante `TriStateField`, tracking 1:1 3D), audit mobile P0/P1/P2 corrigé.
- **Phase 5 (`e2e/accalmie.spec.ts`, `.github/workflows/deploy.yml`, `README.md`)** :
  - Suite Playwright E2E sur build de production (`vite preview`) : persistance après reload, zéro fuite réseau/`localStorage`, **mode hors ligne**, mobile `390×844` (0 débordement, cibles ≥ 48 px), **audit WCAG 2.2 AA (`axe-core`) : 0 violation critical/serious sur les 7 écrans**.
  - Job E2E ajouté à `ci.yml`, workflow `deploy.yml` GitHub Pages (`VITE_BASE_PATH=/accalmie/`, SHAs épinglés), `SafeBoundary` autour des chunks 3D lazy hors ligne.

## Décisions actées
- Dépendances Phase 5 : `@playwright/test` et `@axe-core/playwright` (dev uniquement).
- Déploiement GitHub Pages sur `https://tangozozo.github.io/accalmie/` avec `HashRouter` et PWA `NetworkFirst`.

## Pièges verrouillés en tests
- Contraste hors-mois du calendrier (remplacé `opacity-45` par `text-[var(--text-secondary)]`) et `role="group"` validés par `axe-core` WCAG 2.2 AA.
- `SafeBoundary` protège la saisie crise contre toute indisponibilité d’un chunk 3D lazy avant activation du Service Worker.

## Prochaine étape
- Activer **GitHub Pages (Source : GitHub Actions)** dans les réglages du dépôt `Tangozozo/accalmie` si ce n’est pas déjà fait, puis vérifier l’URL publique.
