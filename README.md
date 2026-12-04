# Distribuer une bibliothèque de supports de cours via un CDN

Projet universitaire de Cloud Computing. L’objectif est de diffuser des supports de cours en PDF via un CDN. La v0.1 fournit deux pages statiques et un catalogue vide.

## Démarrage local

Depuis la racine du dépôt, lancez cette commande avec Python 3.

```sh
python3 -m http.server 3000 --directory public
```

Ouvrez [l’accueil](http://localhost:3000/) ou [la page de suivi](http://localhost:3000/monitoring.html).

## Répartition des tâches

- `feature/catalog` — Organiser les PDF, générer automatiquement le catalogue et permettre la recherche, le filtrage, la consultation et le téléchargement.
- `feature/frontend` — Concevoir le design, l’interface adaptative et la navigation.
- `feature/cdn` — Héberger le site sur Cloudflare Pages, configurer le CDN et le cache, puis assurer le déploiement.
- `feature/monitoring` — Mesurer les performances et en assurer le suivi.
