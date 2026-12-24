<div align="center">
  <img src="docs/banner.svg" alt="Accalmie — Suivi de migraines local-first" width="100%" />

  <p>
    <a href="https://github.com/Tangozozo/accalmie/actions/workflows/ci.yml">
      <img src="https://github.com/Tangozozo/accalmie/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <a href="https://github.com/Tangozozo/accalmie/actions/workflows/deploy.yml">
      <img src="https://github.com/Tangozozo/accalmie/actions/workflows/deploy.yml/badge.svg" alt="Deploy GitHub Pages" />
    </a>
    <img src="https://img.shields.io/badge/WCAG%202.2-AA%20(0%20critical%2Fserious)-A79BFF?style=flat-square" alt="WCAG 2.2 AA" />
    <img src="https://img.shields.io/badge/Local--First-IndexedDB%20%2B%20PWA-181a23?style=flat-square" alt="Local-First" />
    <img src="https://img.shields.io/badge/Telemetry-Zero-181a23?style=flat-square" alt="Zero Telemetry" />
  </p>

  <p>
    <a href="https://tangozozo.github.io/accalmie/"><strong>Ouvrir l’application (GitHub Pages)</strong></a>
    ·
    <a href="#aperçu">Aperçu</a>
    ·
    <a href="#fonctionnalités">Fonctionnalités</a>
    ·
    <a href="#architecture--invariants">Architecture</a>
    ·
    <a href="#développement">Développement</a>
  </p>
</div>

---

**Accalmie** est une application web progressive (**PWA**) de suivi de migraines, conçue pour rester utilisable **en pleine crise** : thème sombre sans noir pur (`#121318`), accent lavande doux (`#A79BFF`), cibles tactiles `≥ 48 px`, zéro compte, zéro traceur et **100 % hors ligne**.

## Aperçu

<table>
  <tr>
    <td width="68%" align="center">
      <img src="docs/screenshots/desktop-3d.png" alt="Accalmie Desktop — Saisie express et sculpture 3D interactive" />
      <br />
      <sub><strong>Desktop (1280×800)</strong> — Sidebar latérale, jauge liquide et buste 3D GLSL avec heatmap de douleur</sub>
    </td>
    <td width="32%" align="center">
      <img src="docs/screenshots/mobile-3d.png" alt="Accalmie Mobile — Dock tactile et carte 3D" />
      <br />
      <sub><strong>Mobile (390×844)</strong> — Dock natif et cibles ≥ 48 px</sub>
    </td>
  </tr>
</table>

## Fonctionnalités

- **Saisie express (< 15 s) & sculpture 3D** :
  - Enregistrement immédiat de l’intensité (`0–10`) et de l’heure (`ISO UTC` + fuseau `IANA`).
  - **Modèle 3D interactif (Three.js / GLSL)** pour pointer directement la zone douloureuse (*Front*, *Tempes*, *Yeux*, *Arrière*, *Nuque*, *Diffus*), avec angles rapides, rotation clavier et **Mode repos visuel (sans 3D)** en 1 clic.
- **Fiche complète en tri-état strict** :
  - Symptômes, aggravation à l’effort et impact valent `'unassessed'` par défaut — jamais comptés comme `'absent'`.
  - Autosauvegarde du brouillon **uniquement dans IndexedDB** (`localStorage` inutilisé).
- **Médicaments, prises & journal quotidien** :
  - Catalogue personnel avec archivage, suivi du soulagement à `2 h` / `24 h`, suppression avec **annulation immédiate (Undo)**.
  - Journal quotidien optionnel (sommeil, qualité, stress, hydratation, caféine, repas sauté en tri-état).
- **Calendrier mensuel & analyses factuelles** :
  - Règles de dates exactes : une crise passant minuit compte sur chaque jour touché ; deux crises le même jour = `1` jour.
  - Repères sur 30 jours glissants (`9/10`, `14/15`, `29/30 j`) et graphiques mensuels, sans jamais poser de diagnostic.
- **Rapport médecin, sauvegardes & urgence** :
  - Impression propre (`@media print`) et export **PDF 100 % hors ligne** (`jsPDF`).
  - Export/import JSON validé par Zod et sauvegarde chiffrée native **Web Crypto (`PBKDF2-SHA256` + `AES-GCM-256`)**.
  - Écran **Urgence (15 / 112)** accessible hors ligne depuis l’en-tête et la saisie.

## Architecture & invariants

```text
src/
  app/       Routes (HashRouter), layout responsive (sidebar + dock mobile)
  features/  crise, calendrier, journal, medicaments, stats, rapport, reglages, urgence
  domain/    Types Zod, règles métier, statistiques et crypto (fonctions pures)
  data/      Base Dexie (IndexedDB v2), migrations testées, repositories
  ui/        Composants accessibles (buste 3D GLSL, orbe Aurora, SpotlightCard, TriState)
  tests/     Tests unitaires et intégration Vitest + fake-indexeddb
e2e/         Tests Playwright + audit WCAG 2.2 AA (axe-core)
```

| Principe | Garantie technique |
|---|---|
| **Local-first & zéro fuite** | Aucune donnée envoyée à un tiers, zéro `localStorage`, CSP stricte sans CDN. |
| **Pas de diagnostic** | Synthèse factuelle uniquement (« associé à »), aucune recommandation de dose. |
| **Tri-état obligatoire** | `'present' | 'absent' | 'unassessed'`, défaut `'unassessed'`. |
| **PWA sécurisée** | Service Worker `NetworkFirst` sur les navigations HTML (`vite-plugin-pwa`). |
| **Qualité vérifiée** | `47` tests Vitest + `4` suites Playwright E2E + `0` violation WCAG 2.2 AA critical/serious. |

## Développement

```bash
npm install
npm run dev        # Serveur de développement Vite
npm run verify     # Porte unique : lint + typecheck + vitest + build PWA
npm run test:e2e   # Suite Playwright + audit WCAG 2.2 AA (axe-core)
```

> **Note médicale** : Accalmie suit et résume vos notes personnelles. L’application ne remplace pas un avis médical, ne pose pas de diagnostic et ne recommande aucun traitement.
