# Distribuer une bibliothèque de supports de cours via un CDN

Projet universitaire de Cloud Computing. L’objectif est de diffuser des supports de cours en PDF via un CDN.

## Démarrage local

Depuis la racine du dépôt, lancez cette commande avec Python 3.

```sh
python3 -m http.server 3000 --directory public
```

Ouvrez [l’accueil](http://localhost:3000/) ou [la page de suivi](http://localhost:3000/monitoring.html).

## Catalogue des supports

L’accueil affiche les PDF disponibles et le nombre de résultats. Il permet de rechercher par titre ou module, de filtrer par module et catégorie, puis de consulter ou de télécharger chaque PDF.

Placez les fichiers dans `public/supports/<module>/<catégorie>/<titre>.pdf`. Utilisez les catégories `Cours`, `TP`, `TD` et `Examens`. Le nom du fichier sans l’extension devient le titre affiché, espaces et accents compris.

Après un ajout ou une suppression de PDF, régénérez `public/data/catalog.json` depuis la racine du dépôt.

```sh
python3 generate_catalog.py
```

Pour refaire l’interface, modifiez le HTML et le CSS en conservant les identifiants `catalog-*` de `public/index.html` et les attributs `data-*` du modèle `catalog-item`. `public/js/app.js` s’appuie sur ces éléments pour gérer la recherche, les filtres et l’affichage des résultats.

## Répartition des tâches

- `feature/catalog` — Organiser les PDF, générer automatiquement le catalogue et permettre la recherche, le filtrage, la consultation et le téléchargement.
- `feature/frontend` — Concevoir le design, l’interface adaptative et la navigation.
- `feature/cdn` — Héberger le site sur Cloudflare Pages, configurer le CDN et le cache, puis assurer le déploiement.
- `feature/monitoring` — Mesurer les performances et en assurer le suivi.
