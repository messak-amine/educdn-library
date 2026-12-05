# BiblioCloud — Mini-projet N° 2 (AWS S3 & CloudFront)

Application web statique de distribution de supports de cours PDF via un CDN (**Amazon CloudFront**) depuis un bucket **Amazon S3 privé**.

## Rôle de la branche `feature/frontend`

- **Design system & thème adaptatif** : mode clair/sombre persisté, contraste élevé, zéro dépendance externe.
- **Interface adaptative (Responsive)** :
  - *Desktop* : barre latérale fixe, grille 3 colonnes ou vue liste.
  - *Tablette* : grille 2 colonnes.
  - *Mobile* : tiroir latéral coulissant, barre de navigation rapide, grille 1 colonne.
- **Navigation complète** :
  - Vues par hash : `#catalogue`, `#cdn-lab` (Démo CDN Miss/Hit & S3 403), `#architecture`.
  - Fil d'Ariane dynamique, recherche instantanée (`/` ou `Ctrl+K`), filtres combinables (module, type, semestre, favoris) et modale d'aperçu PDF.

## Structure des fichiers

```text
frontend/
├── index.html          # Structure HTML5 sémantique et vues SPA
├── config.js           # URLs CloudFront / S3 configurables pour la soutenance
├── css/styles.css      # Design system, thème clair/sombre et responsive
├── js/app.js           # Navigation, filtres, modale PDF et inspecteur CDN
├── data/courses.json   # Manifeste JSON des supports de cours
└── pdfs/               # Supports PDF de démonstration
```

## Aperçu local

Pour tester le chargement de `data/courses.json` et l'aperçu PDF via HTTP :

```powershell
cd frontend
python -m http.server 8080 --bind 127.0.0.1
```

Ouvrez ensuite `http://127.0.0.1:8080`.

## Intégration AWS (S3 + CloudFront)

1. Renseignez `s3DirectBaseUrl` (et optionnellement `cloudFrontBaseUrl`, ou laissez `""` si le site est hébergé directement sur CloudFront) dans `frontend/config.js`.
2. Synchronisez le dossier `frontend/` vers le bucket S3 privé :
   ```bash
   aws s3 sync frontend/ s3://VOTRE-BUCKET-PRIVE --delete
   ```
3. Vérifiez dans l'onglet **Démo CDN** ou en terminal :
   - **Accès CloudFront (2 requêtes successives)** : `X-Cache: Miss from cloudfront` puis `X-Cache: Hit from cloudfront`.
   - **Accès direct S3** : `403 Forbidden` (`AccessDenied`).
