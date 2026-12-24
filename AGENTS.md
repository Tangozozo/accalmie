# AGENTS.md — Accalmie

Application web **local-first** de suivi de migraines (français, mobile-first, WCAG 2.2 AA).
Objectif : noter une crise en < 15 s, comprendre ses tendances, produire un rapport médecin.

## Commandes

> Sous Windows PowerShell 5.1, `npm.ps1` peut être bloqué : utiliser `npm.cmd`.

- `npm run dev` — serveur de développement Vite
- `npm run verify` — **porte unique** : `lint` + `typecheck` + `test` + `build`
- `npm run lint` — ESLint strict
- `npm run typecheck` — `tsc --noEmit`
- `npm run test` — Vitest (run unique)
- `npm run build` — build de production (`VITE_BASE_PATH` optionnel pour GitHub Pages)

## Architecture

```text
src/
  app/       routes, layout, thème
  features/  crise, journal, calendrier, stats, rapport, reglages, urgence
  domain/    types, schémas Zod, règles métier, statistiques (fonctions pures uniquement)
  data/      Dexie (IndexedDB), repositories, migrations, import/export
  ui/        composants accessibles réutilisables
  tests/     setup et tests transverses
```

## Invariants non négociables

1. **Local-first & zéro fuite** : aucune donnée de santé envoyée à un tiers, ni dans l’URL, `console.log`, `localStorage`, ni notifications. Brouillons stockés uniquement dans IndexedDB.
2. **Pas de diagnostic** : l’app suit et résume. Jamais de verdict médical (« migraine chronique ») ni de recommandation de traitement/dose. Corrélations formulées « associé à », jamais « causé par ».
3. **Tri-état obligatoire** : symptômes et champs du journal valent `'unassessed'` par défaut (`'present' | 'absent' | 'unassessed'`). Un champ non renseigné n’est jamais compté comme `'absent'` ou « sans douleur ».
4. **Dates** : UUID + `createdAt`/`updatedAt` en ISO UTC, fuseau IANA stocké (`timezone`). Une crise passant minuit compte sur chaque jour touché ; deux crises le même jour = 1 jour.
5. **Séparation stricte** : toute règle métier et statistique est une fonction pure dans `src/domain`, testée aux bornes exactes (9/10, 14/15, 29/30 j).
6. **Utilisable en pleine crise** : thème sombre par défaut sans noir pur (`#121318`), accent lavande doux (`#A79BFF`), rouge (`#D96B6B`) réservé à l’urgence, cibles ≥ 48 px, transitions ≤ 200 ms coupées sous `prefers-reduced-motion`, la couleur n’est jamais le seul indicateur.
7. **Sécurité & PWA** : CSP stricte, zéro CDN tiers, Service Worker impérativement `network-first` sur les navigations HTML.
8. **Qualité** : cycle Research → Plan → Implement, zéro dépendance sans accord, chaque bug corrigé ajoute un test permanent. Mettre à jour `progress.md` (≤ 30 lignes) à chaque fin de phase.
