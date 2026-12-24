# Accalmie

Application web **local-first**, **100 % hors ligne** et **sans traceur** pour suivre ses migraines, comprendre ses tendances et préparer ses consultations médicales.

> **Démo GitHub Pages** : https://tangozozo.github.io/accalmie/

## Fonctionnalités clés

- **Saisie express (< 15 s)** : intensité `0–10`, heure ISO UTC + fuseau IANA, et **sculpture 3D interactive** pour pointer directement la zone douloureuse (avec Mode repos visuel sans 3D en 1 clic).
- **Fiche crise complète en tri-état** : symptômes, aggravation à l’effort et impact valent `'unassessed'` par défaut (jamais `'absent'`), brouillon autosauvegardé uniquement dans IndexedDB.
- **Médicaments, prises & journal quotidien** : suivi personnel avec archivage, soulagement 2 h / 24 h, suppression avec annulation (Undo) et journal optionnel par date.
- **Calendrier mensuel & analyses factuelles** : règles de dates exactes (crise passant minuit, déduplication même jour), repères 30 jours glissants (`9/10`, `14/15`, `29/30 j`) sans diagnostic, graphiques Recharts.
- **Rapport médecin & sauvegardes** : impression propre, export PDF 100 % hors ligne (`jsPDF`), export/import JSON validé (Zod) et sauvegarde chiffrée native Web Crypto (`PBKDF2-SHA256` + `AES-GCM-256`).
- **Urgence 15 / 112 & PWA** : écran d’urgence hors ligne accessible partout, Service Worker `NetworkFirst` sur les navigations HTML, CSP stricte zéro CDN.

## Confidentialité & limites

- Aucune donnée de santé n’est envoyée à un serveur, ni stockée dans `localStorage`, l’URL ou les logs.
- Accalmie suit et résume vos notes : l’application ne pose pas de diagnostic médical et ne recommande aucun traitement ni aucune dose.

## Développement

```bash
npm install
npm run dev        # Serveur local Vite
npm run verify     # Porte unique : lint + typecheck + vitest + build
npm run test:e2e   # Suite Playwright + audit WCAG 2.2 AA (axe-core)
```
