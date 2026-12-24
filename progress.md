# État du projet — Accalmie

## Phase actuelle
- **Phase 3 (Analyses, graphiques & repères ICHD-3)** : terminée (`npm run verify` vert, 39/39 tests).

## Fait
- **Phases 0–2** : socle Vite/React 19/TS/Tailwind v4/Zod/Dexie v2 (migration v1 → v2), mode express < 15 s, fiche tri-état + brouillon IndexedDB, médicaments/prises + Undo, journal quotidien, calendrier mensuel filtrable, urgence 15/112, export JSON.
- **Statistiques pures (`src/domain/analytics.ts`)** : fenêtres glissantes exactes (`29/30 j`), repères ICHD-3 factuels sans diagnostic (`9/10 j` prises spécifiques, `14/15 j` crises et antalgiques simples), taux symptômes uniquement sur crises évaluées (exclusion `'unassessed'`), déclencheurs et sommeil formulés « associé à ».
- **Écran Analyses (`src/features/stats/AnalyticsPage.tsx`)** : périodes `30 jours` / `90 jours` / `Tout`, cartes synthétiques, repères 30 j, graphique mensuel Recharts (6 mois) + équivalent textuel accessible.

## Décisions actées
- Dépendance Phase 3 : `recharts` (zéro rouge urgence dans les graphiques, accent lavande `#A79BFF`).
- Formulation strictement descriptive (« repère habituel », « associé à », jamais de diagnostic ni de causalité).

## Pièges verrouillés en tests
- Bornes exactes testées : `J-29` inclus / `J-30` exclu, `9` vs `10` j triptans, `14` vs `15` j crises et antalgiques simples.
- Symptômes `'unassessed'` et `sleepHours === null` exclus des dénominateurs et moyennes.

## Prochaine phase
- **Phase 4 — Rapport médecin, import/sauvegarde & PWA** : rapport médecin imprimable/PDF (`jsPDF`), import JSON validé + sauvegarde chiffrée, PWA hors ligne (`network-first` sur navigations HTML).
