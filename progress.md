# État du projet — Accalmie

## Phase actuelle
- **Phase 4 + Refonte UI/3D** : terminée (`npm run verify` vert, 47/47 tests).

## Fait
- **Phases 0–4** : socle Vite/React 19/TS/Tailwind v4/Zod/Dexie v2, saisie express < 15 s, fiche tri-état + brouillon IndexedDB, médicaments/prises + Undo, journal quotidien, calendrier mensuel filtrable, analyses aux bornes (`9/10`, `14/15`, `29/30 j`) + Recharts, rapport médecin PDF/print, import JSON + sauvegarde chiffrée AES-GCM-256, PWA `NetworkFirst`.
- **Refonte frontend & 3D interactive (`src/ui/HeadPainMap3D.tsx`, `src/ui/CalmOrb3D.tsx`, `src/app/Layout.tsx`)** :
  - **Tête 3D interactive** (Three.js lazy-loaded) sur la fiche crise : cliquer directement la zone douloureuse (Front, Tempe G/D, Œil G/D, Arrière, Nuque, Diffus) met à jour `locations` et `painSide`, rotation tactile/souris + 4 angles rapides.
  - **Orbe d’Accalmie 3D** (shader GLSL basse luminosité) sur l’Accueil + synthèse 30 j (`tabular-nums`).
  - **Sidebar desktop (`260 px`) + dock mobile-native** (`safe-area-inset-bottom`, icônes SVG inline, anti-zoom iOS `16 px`, `touch-action: manipulation`), **Mode repos visuel (sans 3D)** persisté dans IndexedDB.

## Décisions actées
- Dépendance 3D : `three` (chargée uniquement en `React.lazy`, zéro CDN, fallback gracieux sans WebGL et sous `prefers-reduced-motion`).
- Skills installés globalement : `blader/humanizer`, `shadcn/ui` (en plus de `impeccable`, `interface-design`, `mobile-native`, `ponytail`).

## Pièges verrouillés en tests
- Fallback WebGL gracieux et persistance du Mode repos visuel (`reducedVisuals`) dans IndexedDB.
- Tous les invariants préservés (tri-état `'unassessed'`, `localStorage.length === 0`, rouge réservé urgence).

## Prochaine phase
- **Phase 5 — Qualité E2E, accessibilité WCAG 2.2 AA & déploiement GitHub Pages** : tests E2E Playwright (hors ligne, mobile, clavier, contraste), workflow GitHub Pages.
