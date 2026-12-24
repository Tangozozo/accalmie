# État du projet — Accalmie

## Phase actuelle
- **Phase 0 (Fondations & Harness)** : terminée (`npm run verify` vert, 7/7 tests).

## Fait
- Initialisation Vite + React 19 + TypeScript strict + Tailwind CSS v4 + React Router + Zod + Vitest.
- Harness `npm run verify` (`lint` + `typecheck` + `test` + `build`) et CI GitHub Actions (Linux + Windows, SHA épinglés).
- Modèle de domaine initial (`src/domain/types.ts`) avec tri-état `'unassessed'` par défaut.
- Thème sombre basse luminosité (fond `#121318`, accent lavande `#A79BFF`, rouge `#D96B6B` réservé urgence) et shell navigable 5 entrées + accès Urgence.

## Décisions actées
- Nom de l’app et du dépôt GitHub public : **Accalmie** (`accalmie`).
- Accent principal : lavande `#A79BFF` ; cibles tactiles ≥ 48 px ; CSP stricte zéro CDN.
- Dépendances installées au fil des phases (Dexie en Phase 1, Recharts en Phase 3, PWA/jsPDF en Phase 4, Playwright en Phase 5).

## Pièges verrouillés en tests
- Symptômes tri-état initialisés à `'unassessed'` par défaut (jamais `'absent'`).
- Zéro dépendance `localStorage` et zéro `console.log` (règle ESLint `no-console`).

## Prochaine phase
- **Phase 1 — MVP** : base Dexie (IndexedDB), mode express (< 15 s), fiche crise complète (symptômes tri-état, brouillon IndexedDB), historique, écran d’urgence complet hors ligne, export JSON.
