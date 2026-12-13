# BiblioCloud

[Consulter le catalogue](http://136.82.202.219/index.html) · [Tester le CDN](http://136.82.202.219/index.html#cdn-lab)

BiblioCloud est une bibliothèque de **22 supports PDF de démonstration répartis sur 6 modules**. Elle distribue les documents via un CDN tout en gardant le stockage d’origine privé.

## Utiliser la bibliothèque

- Rechercher un titre, un module ou un type de support, avec ou sans accents.
- Combiner les filtres par module et par catégorie (cours, TD, TP ou examens).
- Parcourir le catalogue en grille ou en liste, prévisualiser un PDF et le télécharger.
- Retrouver ses favoris, son mode d’affichage et son thème clair ou sombre dans le même navigateur.
- Envoyer deux requêtes pour un même PDF et comparer l’accès via le CDN avec l’accès direct au bucket.

L’interface utilise HTML, CSS et JavaScript. Le navigateur lit le catalogue JSON et conserve les préférences dans `localStorage`. Python sert à générer le catalogue et à réaliser les mesures. L’application est entièrement statique, sans serveur applicatif ni base de données.

## Architecture Google Cloud

```mermaid
flowchart LR
    A[Navigateur] -->|HTTP| B["Équilibreur externe<br/>educdn-lb"]
    B --> C["Cloud CDN<br/>bibliocloud-backend"]
    C -->|Lecture si nécessaire| D["Cloud Storage privé<br/>bibliocloud-cours-prive<br/>Paris · europe-west9"]
    A -.->|Accès direct · 403| D
```

L’équilibreur de charge externe global `educdn-lb` reçoit les requêtes sur `http://136.82.202.219`. Cloud CDN est activé sur le backend bucket `bibliocloud-backend`. Si une copie valide est disponible en cache, le CDN peut répondre sans relire le fichier dans Cloud Storage.

Le bucket `bibliocloud-cours-prive` se trouve à Paris (`europe-west9`). Le compte de service du répartiteur de charge peut lire les objets grâce à IAM. Les **PDF sont publics via le CDN**. Un accès anonyme au même PDF sous `https://storage.googleapis.com/bibliocloud-cours-prive` a renvoyé `403 AccessDenied`.

## Captures du site en ligne

Ces captures ont été prises le 13 décembre 2026 sur le site en ligne. Elles précèdent les corrections de l’inspecteur et du schéma dans ce dépôt. L’adresse publique utilise HTTP, même si l’ancien schéma indique HTTPS.

| Catalogue | Filtre Cloud Computing |
|---|---|
| ![Catalogue des 22 supports](docs/screenshots/catalogue.png) | ![Quatre supports du module Cloud Computing](docs/screenshots/filtered-catalogue.png) |
| **Thème sombre** | **Deux requêtes via Cloud CDN** |
| ![Catalogue en mode sombre](docs/screenshots/dark-mode.png) | ![Deux réponses HTTP 200 avec Age égal à 20 secondes](docs/screenshots/cdn-test.png) |
| **Architecture** | **Lecture anonyme directe** |
| ![Vue Architecture du site déployé](docs/screenshots/architecture.png) | ![Réponse AccessDenied de Cloud Storage pour le même PDF](docs/screenshots/bucket-access-denied.png) |

## Organisation du dépôt

```text
public/                         Site à publier
├── index.html                  Catalogue, démo CDN et architecture
├── favicon.ico
├── config.js                   Points d’accès de la démo
├── css/styles.css
├── js/app.js
├── data/catalog.json           Catalogue généré
└── supports/                   PDF classés par module et catégorie
generate_catalog.py             Générateur du catalogue
monitoring/                     Script Python, mesures CSV et rapport Excel
docs/screenshots/               Captures du site en ligne
infra/                          Variante AWS conservée à titre de référence
README-GCP.md                   Publication et vérifications sur Google Cloud
```

## Exécution locale

Depuis la racine du dépôt, démarrez le serveur HTTP de Python 3. Aucune installation de bibliothèque supplémentaire n’est nécessaire.

**Windows (PowerShell)**

```powershell
py -3 -m http.server 3000 --directory public
```

**Linux**

```sh
python3 -m http.server 3000 --directory public
```

Ouvrez [le catalogue local](http://localhost:3000/index.html). La recherche, les aperçus et les téléchargements utilisent les fichiers locaux. L’ouverture de `index.html` par double-clic peut bloquer la lecture du JSON.

## Mettre à jour le catalogue

Rangez chaque PDF sous `public/supports/<module>/<catégorie>/<titre>.pdf`. Par exemple, `public/supports/Cloud Computing/TP/Déploiement d’un site statique.pdf` apparaît dans le module *Cloud Computing* avec la catégorie *TP*.

Après chaque ajout, déplacement ou suppression, lancez `python3 generate_catalog.py` sous Linux ou `py -3 generate_catalog.py` sous Windows. Le script recrée [le catalogue JSON](public/data/catalog.json). Il conserve les noms d’origine, y compris les espaces et les accents. Versionnez le JSON et les PDF ensemble.

## Déploiement et cache

Seul le **contenu de `public/`** est synchronisé à la racine du bucket. Après publication, invalidez les chemins modifiés sur `educdn-lb`, puis contrôlez le site via `/index.html`. Le [guide Google Cloud](README-GCP.md) détaille les commandes. La [variante AWS](infra/GUIDE-AWS.md) est conservée pour comparaison.

L’onglet **Démo CDN** utilise les adresses de [config.js](public/config.js). Depuis le serveur local, vider le champ du CDN permet de tester les requêtes sur les fichiers locaux. Pour examiner le cache de Google Cloud, ouvrez la [démo en ligne](http://136.82.202.219/index.html#cdn-lab). Un nouveau paramètre `demo` ne garantit pas un premier MISS.

Les réponses PDF observées comportaient `Cache-Control: public,max-age=3600`. Dans la capture, les deux réponses indiquent `Age: 20`. Cet en-tête donne une estimation de l’âge de la réponse en secondes. Les journaux de Cloud CDN permettent de confirmer si le cache a servi une requête. Si CORS masque le statut de l’accès direct, ouvrez le lien du bucket dans un nouvel onglet ou exécutez la commande `curl` proposée.

## Mesures de performance

Le 13 décembre 2026, l’équipe a envoyé dix paires de requêtes pour *Introduction au Big Data*, un PDF de **715 octets**. Le script mesure le temps total côté client, jusqu’à la fin de la lecture du fichier.

| Indicateur | Résultat |
|---|---:|
| Requêtes PDF via le CDN | 20 |
| HIT probables | 19 |
| Taux de HIT estimé | 95 % |
| Durée moyenne des HIT probables | 92,17 ms |
| Durée du seul MISS probable | 185,85 ms |
| Réduction observée | 50,41 % |

Le rapport classe une réponse HTTP 200 avec `Age`, y compris `Age: 0`, comme un HIT probable et une réponse sans cet en-tête comme un MISS probable. Ces indices restent ambigus. La réduction compare la moyenne de 19 requêtes à une seule autre mesure, toutes via le CDN. Avec un si petit fichier et un seul MISS probable, ce résultat ne permet ni de prédire les performances sur d’autres documents ni de mesurer le gain par rapport à un accès sans CDN.

[Protocole et exécution du script](monitoring/README.md) · [Données brutes](monitoring/results.csv) · [Rapport Excel](monitoring/Monitoring_BiblioCloud.xlsx)

## Contributions

| Contributeur dans l’historique Git | Travail réalisé |
|---|---|
| [Amine Messak](https://github.com/messak-amine) | Structure du dépôt, organisation des PDF, génération du catalogue et intégration de l’interface |
| [Abdelali Sadik](https://github.com/sadiik2) | Interface adaptative, navigation, thèmes et infrastructure AWS de référence |
| [Aymen Samoudi](https://github.com/SAMAymen) | Déploiement Google Cloud, adaptation de l’interface au CDN et rédaction du guide |
| [Anass Lazar](https://github.com/11laz) | Script de monitoring, campagne de mesures et analyse dans Excel |

## Contexte universitaire

Nous avons réalisé BiblioCloud dans le cadre du **module de Cloud Computing** au troisième semestre du master IISE. Ce projet nous a permis de mettre en pratique le stockage objet, de configurer les droits d’accès aux fichiers et de mesurer les temps de réponse du CDN.
