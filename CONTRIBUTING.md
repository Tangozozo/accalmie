# Contribuer à Accalmie

Merci de votre intérêt pour **Accalmie**. Avant de proposer une modification, prenez connaissance des règles du dépôt dans [AGENTS.md](AGENTS.md).

## Règles non négociables

1. **Local-first & zéro fuite** : aucune requête réseau avec des données de santé, aucun CDN tiers, zéro `localStorage`, zéro `console.log` en production.
2. **Pas de diagnostic médical** : jamais de verdict (« migraine chronique ») ni de recommandation de traitement ou de dose. Les corrélations utilisent « associé à ».
3. **Tri-état obligatoire** : tout symptôme ou champ de journal non renseigné vaut `'unassessed'` (ou `null`), jamais `'absent'`.
4. **Accessibilité & confort de crise** : cibles tactiles `≥ 48 px`, respect de `prefers-reduced-motion`, rouge `#D96B6B` réservé à l’urgence.
5. **Logique pure isolée** : toute règle métier et statistique va dans `src/domain/` et est testée aux bornes exactes.

## Workflow recommandé

```bash
npm install
npm run verify     # lint + typecheck + vitest + build
npm run test:e2e   # Playwright + audit WCAG 2.2 AA (axe-core)
```

Toute correction de bug doit s’accompagner d’un test permanent.
