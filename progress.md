# État du projet — Accalmie

## Phase actuelle
- **Phase 4 (Rapport médecin, import/chiffrement & PWA)** : terminée (`npm run verify` vert, 45/45 tests).

## Fait
- **Phases 0–3** : socle Vite/React 19/TS/Tailwind v4/Zod/Dexie v2 (migration v1 → v2), saisie express < 15 s, fiche tri-état + brouillon IndexedDB, médicaments/prises + Undo, journal quotidien, calendrier mensuel filtrable, analyses pures aux bornes (`9/10`, `14/15`, `29/30 j`) + Recharts, urgence 15/112.
- **Rapport médecin (`src/domain/report.ts`, `src/features/rapport/`)** : synthèse factuelle 30 j / 90 j / Tout, impression (`@media print`) et export PDF 100 % hors ligne (`jspdf` en import dynamique).
- **Import JSON & sauvegarde chiffrée (`src/domain/crypto.ts`, `src/features/reglages/`)** : import validé par Zod en transaction Dexie (`merge` ou `replace`), chiffrement/déchiffrement natif Web Crypto (`PBKDF2-SHA256` + `AES-GCM-256`).
- **PWA hors ligne (`vite.config.ts`, `public/icon.svg`)** : manifeste local zéro CDN, Service Worker `NetworkFirst` sur les navigations HTML (`navigateFallback: null`), code-splitting `React.lazy` sur Analyses/Rapport.

## Décisions actées
- Dépendances Phase 4 : `jspdf` (runtime, import dynamique) et `vite-plugin-pwa` (dev).
- Chiffrement natif Web Crypto API (zéro dépendance crypto tierce).

## Pièges verrouillés en tests
- Aller-retour AES-GCM-256 + rejet mauvais mot de passe et JSON invalide.
- Import atomique Dexie en modes `merge` (dédoublonnage `dailyLogs` par `date`) et `replace`.

## Prochaine phase
- **Phase 5 — Qualité E2E, accessibilité WCAG 2.2 AA & déploiement GitHub Pages** : tests E2E Playwright (hors ligne, mobile, clavier, contraste), workflow GitHub Pages.
