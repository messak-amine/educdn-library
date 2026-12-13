# Mesures de performance de BiblioCloud

Anass Lazar a réalisé cette expérience le 13 décembre 2026 sur la branche `feature/monitoring`. Les [mesures brutes](results.csv) et le [rapport Excel](Monitoring_BiblioCloud.xlsx) conservent les résultats de cette campagne.

## Protocole

Le script envoie dix paires de requêtes GET via Cloud CDN pour le même PDF de 715 octets, *Introduction au Big Data*. Chaque paire utilise deux fois la même URL avec une nouvelle valeur du paramètre `demo`. L’effet de ce paramètre dépend de la clé de cache configurée. La première requête d’une paire peut déjà trouver le fichier en cache.

Trois contrôles complètent ces vingt requêtes. Le catalogue a répondu avec le code HTTP 200, l’accès anonyme au PDF directement dans Cloud Storage avec le code 403 et la demande d’un objet inexistant via le CDN avec le code 404.

Le champ `headers_ms` mesure le délai jusqu’à la réception des en-têtes HTTP. Les résultats ci-dessous utilisent `total_ms`, le temps mesuré côté client jusqu’à la fin de la lecture du fichier.

## Résultats de la campagne

| Indicateur | Résultat |
|---|---:|
| Requêtes PDF via le CDN | 20 |
| HIT probables | 19 |
| MISS probable | 1 |
| Taux de HIT estimé | 95 % |
| Temps moyen des HIT probables | 92,17 ms |
| Temps médian des HIT probables | 86,87 ms |
| Temps du seul MISS probable | 185,85 ms |
| Écart observé | 93,68 ms |
| Réduction relative observée | 50,41 % |

Pour les réponses HTTP 200 du PDF, le rapport classe un en-tête `Age` présent comme un HIT probable et son absence comme un MISS probable. Deux réponses avaient un âge de zéro seconde. Cette valeur est ambiguë, tout comme l’absence de l’en-tête. Seuls des renseignements supplémentaires, par exemple les journaux du répartiteur de charge, permettraient de confirmer le comportement de Cloud CDN.

La réduction observée compare la moyenne des 19 HIT probables au seul MISS probable, les deux via le CDN. L’expérience porte sur un petit fichier et reste sensible aux variations du réseau. Elle ne mesure pas directement le gain par rapport à un téléchargement sans CDN et ne garantit pas ces performances pour les autres documents.

## Relancer les tests

Depuis la racine du dépôt, Python 3 suffit. Sous Windows, remplacez `python3` par `py -3`.

```sh
python3 monitoring/monitor.py --pairs 10
```

Le script accepte de 1 à 50 paires et crée un nouveau fichier horodaté `monitoring/results-*.csv`. Pour un contrôle rapide, vous pouvez choisir un nom de fichier qui n’existe pas encore.

```sh
python3 monitoring/monitor.py --pairs 1 --output controle.csv
```

Le script refuse d’écraser un fichier existant et ne modifie jamais le classeur. Il exclut du taux estimé les échecs de transfert, les statuts autres que 200, les valeurs `Age` invalides et les trois contrôles. La vérification de l’accès direct vient de Python et reste indépendante des restrictions CORS du navigateur.
