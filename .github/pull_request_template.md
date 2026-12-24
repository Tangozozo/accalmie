## Résumé

<!-- Décrivez brièvement les changements apportés -->

## Checklist

- [ ] `npm run verify` passe (lint + typecheck + vitest + build)
- [ ] `npm run test:e2e` passe (Playwright + audit WCAG 2.2 AA `axe-core`)
- [ ] Aucune donnée de santé envoyée à un tiers ni stockée dans `localStorage`
- [ ] Tri-état `'unassessed'` préservé sur les nouveaux champs
- [ ] Cibles tactiles `≥ 48 px` et `prefers-reduced-motion` respectés
