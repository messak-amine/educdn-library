# Déploiement de BiblioCloud sur Google Cloud

Le [site de démonstration](http://136.82.202.219/index.html) utilise une adresse IP en HTTP. Le chemin `/index.html` fait partie de l’adresse.

## Configuration du déploiement universitaire

| Composant | Configuration consignée par l’équipe |
|---|---|
| Équilibreur de charge externe global | `educdn-lb`, adresse `136.82.202.219` |
| Backend bucket | `bibliocloud-backend`, Cloud CDN activé |
| Cache | Mode `FORCE_CACHE_ALL`, durée de référence de 3 600 secondes |
| Cloud Storage | `bibliocloud-cours-prive`, classe Standard, région `europe-west9` (Paris) |
| Accès au bucket | Contrôle uniforme des accès et prévention de l’accès public activée |
| Lecture des objets | Rôle IAM `Storage Object Viewer` attribué au compte de service du répartiteur de charge sur le bucket |

La lecture anonyme directe d’un objet est refusée. En revanche, les fichiers distribués par le CDN sont accessibles à toute personne qui connaît leur URL. Il faut donc limiter le contenu publié aux documents destinés à la diffusion publique.

## Mettre à jour le site existant

Depuis la racine du dépôt, avec un compte autorisé sur le projet Google Cloud de l’équipe, vérifiez le projet actif et les changements prévus.

```sh
gcloud config get-value project
python3 generate_catalog.py
gcloud storage rsync public gs://bibliocloud-cours-prive --recursive --dry-run
```

La synchronisation place le **contenu** de [`public/`](public/) à la racine du bucket. Elle conserve les objets distants absents du dossier local. Contrôlez la liste avant de publier.

```sh
gcloud storage rsync public gs://bibliocloud-cours-prive --recursive
```

Dans **Load balancing → educdn-lb → Cache invalidation**, invalidez les chemins modifiés, par exemple `/index.html`, `/config.js`, `/js/app.js`, `/css/styles.css`, `/favicon.ico` et `/data/catalog.json` selon les fichiers publiés. Incluez les PDF dont le contenu a changé sans changement d’URL. Une publication ne nécessite aucun changement des droits du bucket.

Vérifiez ensuite le catalogue, une consultation et un téléchargement depuis l’adresse du site. Une mise à jour du dépôt GitHub seule ne publie pas les fichiers sur Google Cloud.

## Vérifier la distribution du même PDF

Les deux requêtes suivantes lisent le corps de la réponse et affichent les en-têtes. Sous Linux, depuis un terminal, exécutez le bloc puis comparez le statut, `Cache-Control` et `Age`.

```sh
pdf='supports/Big%20Data/Cours/Introduction%20au%20Big%20Data.pdf'
for essai in 1 2
do
  curl -sS -D - -o /dev/null "http://136.82.202.219/$pdf"
done
curl -i "https://storage.googleapis.com/bibliocloud-cours-prive/$pdf"
```

Le CDN doit servir le PDF avec le statut `200`. Le dernier appel interroge Cloud Storage sans authentification. Le refus observé est `403 AccessDenied`. Une erreur CORS dans l’inspecteur signifie que le navigateur ne peut pas lire la réponse. La navigation directe ou la commande `curl` permet alors de consulter le statut.

Le contrôle initial de l’équipe, le 12 décembre 2026, a donné deux réponses HTTP 200. La première, en 138 ms, ne comportait pas d’en-tête `Age`. La seconde, en 90 ms, indiquait `Age: 0`. La [capture du 13 décembre](docs/screenshots/cdn-test.png) montre un autre essai, sur le PDF d’introduction au cloud computing, avec `Age: 20` pour les deux réponses.

Ces observations illustrent la variabilité du cache. Un objet peut être présent dès la première requête. Ajouter un paramètre `demo` ne change la clé de cache que si la configuration le prend en compte. Les journaux Cloud CDN permettent de confirmer si le cache a servi une réponse. La [campagne de monitoring](monitoring/README.md) présente les mesures réalisées séparément sur vingt requêtes.
