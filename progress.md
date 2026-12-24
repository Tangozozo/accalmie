# État du projet — Accalmie

## Phase actuelle
- **Phase 2 (Médicaments, journal & calendrier)** : terminée (`npm run verify` vert, 33/33 tests).

## Fait
- **Phase 0 & 1** : socle Vite/React 19/TS/Tailwind v4/Zod/Dexie v2 (migration v1 → v2 testée), mode express < 15 s, fiche crise tri-état + brouillon IndexedDB, urgence 15/112, export JSON.
- **Médicaments & prises (`src/domain/medication.ts`, `src/features/medicaments/`)** : catalogue personnel avec archivage, prises liées ou non à une crise, soulagement 2 h / 24 h à `'unassessed'` par défaut, suppression avec Undo.
- **Journal quotidien (`src/domain/dailyLog.ts`, `src/features/journal/`)** : 1 fiche par date (`YYYY-MM-DD`), tous champs optionnels (`null` / `'unassessed'` par défaut), navigation veille/lendemain.
- **Calendrier mensuel & filtres (`src/domain/calendar.ts`, `src/features/calendrier/`)** : grille mensuelle accessible (intensité, marqueurs M/J), détail du jour, filtres mois / intensité ≥ 7 / avec prise.

## Décisions actées
- Zéro dépendance supplémentaire en Phase 2 (calendrier natif + `Intl.DateTimeFormat` IANA).
- Une crise passant minuit compte sur chaque jour touché ; deux crises le même jour = 1 jour distinct.
- Thème sombre `#121318`, accent lavande `#A79BFF`, rouge `#D96B6B` réservé à l’urgence, cibles ≥ 48 px.

## Pièges verrouillés en tests
- Tri-état `'unassessed'` et `null` préservés sur crises, prises et journal quotidien (`localStorage.length === 0`).
- Règles de dates (passage minuit, déduplication même jour, année bissextile) testées en fonctions pures.

## Prochaine phase
- **Phase 3 — Analyses, graphiques & repères ICHD-3** : statistiques pures testées aux bornes exactes (9/10, 14/15, 29/30 j), graphiques Recharts, corrélations formulées « associé à ».
