# État du projet — Accalmie

## Phase actuelle
- **Phase 1 (MVP)** : terminée (`npm run verify` vert, 23/23 tests).

## Fait
- **Phase 0** : socle Vite + React 19 + TS strict + Tailwind v4 + Zod + Vitest + CI Linux/Windows.
- **Stockage Dexie (`src/data/`)** : tables `attacks`, `intakes`, `medications`, `dailyLogs`, `settings`, `drafts`, schéma v1 → v2 avec migration testée et appel `navigator.storage.persist()`.
- **Mode express & fiche crise (`src/features/crise/`)** : saisie < 15 s (intensité `0–10`, heure ISO UTC + `timezone` IANA), fiche complète (localisation, côté, type, effort, symptômes tri-état `'unassessed'`, prodrome/aura/postdrome, déclencheurs sans cycle menstruel par défaut, impact, notes), autosauvegarde brouillon IndexedDB uniquement.
- **Historique (`src/features/calendrier/`)** : liste chronologique, édition (`/crise/:id`), suppression avec annulation (Undo).
- **Urgence & export (`src/features/urgence/`, `src/features/reglages/`)** : écran 15 / 112 hors ligne (`tel:15`, `tel:112`), export JSON complet versionné sans réseau.

## Décisions actées
- Dépendances Phase 1 : `dexie` (runtime) et `fake-indexeddb` (dev).
- Schéma IndexedDB en version 2 (`painSide`, `prodrome`, `postdrome` ajoutés par migration).
- Thème sombre `#121318`, accent lavande `#A79BFF`, rouge `#D96B6B` réservé à l’urgence, cibles ≥ 48 px.

## Pièges verrouillés en tests
- Tri-état `'unassessed'` par défaut sur tous les symptômes, jamais `'absent'`.
- Brouillons stockés uniquement dans IndexedDB (`localStorage.length === 0`).
- Migration Dexie v1 → v2 vérifiée sur données legacy et rejet `endAt < startAt`.

## Prochaine phase
- **Phase 2 — Médicaments, journal quotidien & calendrier mensuel** : gestion des prises/médicaments (`intakes`, `medications`), journal quotidien tri-état (`dailyLogs`), vue calendrier mensuel + filtres.
