# État du projet — Accalmie

## Phase actuelle
- **Phase 6 (Mise en ligne, perf & dette technique)** : code & tests terminés (`npm run verify` 47/47 + `npm run test:e2e` 13/13 sur Chromium, Firefox, WebKit + 14 captures de référence).

## Fait
- **Phases 0–5** : socle Vite/React 19/TS/Dexie v2/PWA `NetworkFirst`, saisie express + buste 3D GLSL + Aurora/respiration 4/6, médicaments/prises, journal quotidien, calendrier, analyses bornes exactes (`9/10`, `14/15`, `29/30 j`), rapport PDF, sauvegarde AES-GCM-256, E2E WCAG 2.2 AA.
- **Allègement & sécurité (`npm audit`)** :
  - `recharts` supprimé et remplacé par un graphique SVG maison (`AnalyticsPage` : `444 kB` → `10 kB` / `2.70 kB` gzip).
  - `html2canvas` (`202 kB`) et `dompurify` (`34 kB`) exclus du bundle ; imports ciblés Three.js ; routes non critiques en `React.lazy`.
  - Budget de performance CI bloquant (`scripts/check-bundle.mjs`) : `160.84 kB` gzip au premier chargement (limite `165 kB` avec `zod@4.6.7`).
  - `zod@^4.6.7`, `vitest@^5.1.2`, `jsdom@^31.3.0` : **0 vulnérabilité en production** (`npm audit --omit=dev`), 0 critical/high en dev.
- **Multi-moteurs & qualité tests** : Playwright étendu à **Chromium, Firefox, WebKit**, régression visuelle sur 14 captures (`e2e/__screenshots__/`), mock canvas dans `setup.ts`, `role="region"` ajouté sur `HeadPainMap3D`.

## Décisions actées
- Suppression de `recharts` au profit d’un composant SVG natif accessible.
- Limite CI `165 kB` gzip (plancher avec `zod@4.6.7` + `dexie@4` + `react@19`).

## Pièges verrouillés en tests
- `role="region"` sur le conteneur 3D corrige `aria-prohibited-attr` détecté par Firefox/axe-core.

## Prochaine étape
- Activer **GitHub Pages (Source : GitHub Actions)** dans les réglages du dépôt `Tangozozo/accalmie` (`https://tangozozo.github.io/accalmie/` renvoyait 404) et tester la PWA sur iPhone/Android réels, puis **Phase 7** (saisie en < 5 s).
