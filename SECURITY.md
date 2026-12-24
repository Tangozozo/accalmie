# Politique de sécurité et confidentialité

## Modèle de confidentialité

**Accalmie** fonctionne intégralement sur l’appareil de l’utilisateur :
- Aucun compte, aucun serveur applicatif, aucun traceur ni télémétrie.
- Toutes les données (crises, prises, journal, brouillons, réglages) sont stockées localement dans **IndexedDB**.
- L’application impose une **Content Security Policy (CSP)** stricte sans CDN externe et chiffre les sauvegardes protégées via **Web Crypto API (`PBKDF2-SHA256` + `AES-GCM-256`)**.

## Signaler une vulnérabilité

Si vous identifiez une faille de sécurité, une fuite potentielle de données (URL, logs, stockage non chiffré) ou un contournement de la CSP :
- Ouvrez une issue en évitant d’y inclure des données personnelles sensibles, ou contactez directement le mainteneur via GitHub.
