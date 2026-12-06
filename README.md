# BiblioCloud · Bibliothèque de supports de cours

BiblioCloud est une application statique réalisée dans le cadre d’un projet universitaire de Cloud Computing. Elle permet de rechercher, filtrer, consulter et télécharger des supports de cours en PDF. Le catalogue propose également une vue en grille ou en liste, des favoris et un thème clair ou sombre.

## Structure du dépôt

```text
.
├── README.md
├── generate_catalog.py         # Génère le catalogue à partir des PDF
└── public/                     # Contenu à publier sur Amazon S3
    ├── index.html              # Catalogue, inspecteur CDN et architecture
    ├── config.js               # URL de CloudFront et du bucket S3
    ├── css/styles.css
    ├── js/app.js
    ├── data/catalog.json       # Catalogue généré
    └── supports/               # PDF classés par module et catégorie
```

## Démarrage local

Depuis la racine du dépôt, lancez le serveur HTTP de Python 3.

```sh
python3 -m http.server 3000 --directory public
```

Ouvrez [le catalogue](http://localhost:3000/). Les vues [Démo CDN](http://localhost:3000/#cdn-lab) et [Architecture](http://localhost:3000/#architecture) sont accessibles depuis la navigation. Le site s’exécute dans le navigateur avec ses fichiers statiques, sans backend, base de données, compilation ni dépendance supplémentaire.

## Mise à jour du catalogue

Placez les PDF dans `public/supports/<module>/<catégorie>/<titre>.pdf`. Les catégories utilisées sont `Cours`, `TP`, `TD` et `Examens`. Le nom du fichier sans extension devient le titre affiché. Les espaces et les accents sont conservés.

Après un ajout, un déplacement ou une suppression, régénérez le catalogue depuis la racine du dépôt, puis actualisez le navigateur.

```sh
python3 generate_catalog.py
```

Le script recrée `public/data/catalog.json` en enregistrant le module, la catégorie, le titre et le chemin relatif de chaque PDF. Le catalogue et l’inspecteur CDN se mettent à jour à partir de ce fichier. Versionnez les PDF et le JSON généré ensemble.

## Architecture retenue

**Navigateur → Amazon CloudFront → bucket Amazon S3 privé.** CloudFront distribue les fichiers statiques et met les PDF en cache. Le contrôle d’accès à l’origine (OAC) autorise la distribution à lire les objets du bucket privé. L’équipe CDN publie le contenu de `public/` à la racine du bucket, avec `index.html` comme objet racine par défaut de CloudFront. Après publication d’un catalogue mis à jour, sa visibilité dépend de la politique de cache CloudFront appliquée à `data/catalog.json`.

Les points d’accès se règlent dans `public/config.js` ou temporairement dans l’onglet **Démo CDN**.

- `cloudFrontBaseUrl` vide utilise l’origine et le chemin de base du site. Une distribution sur une autre origine doit autoriser les requêtes CORS du site pour les téléchargements. Pour l’inspecteur, elle doit aussi exposer les en-têtes `X-Cache`, `Age` et `X-Amz-Cf-Pop`.
- `s3DirectBaseUrl` contient l’URL du bucket privé et sert uniquement au test d’accès direct. Si le navigateur ne peut pas lire le statut HTTP, l’inspecteur propose une commande `curl` pour vérifier la réponse. La démonstration **Miss → Hit** utilise le même PDF pour les deux requêtes et dépend de la politique de cache de la distribution.

## Répartition des tâches

- `feature/catalog` — Organiser les PDF, générer automatiquement le catalogue et permettre la recherche, le filtrage, la consultation et le téléchargement.
- `feature/frontend` — Concevoir le design, l’interface adaptative et la navigation.
- `feature/cdn` — Configurer l’hébergement Amazon S3, la distribution CloudFront et son cache, puis assurer le déploiement.
- `feature/monitoring` — Mesurer les performances et en assurer le suivi.
