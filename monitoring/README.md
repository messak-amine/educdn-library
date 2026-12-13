## Résultats expérimentaux — Monitoring

**Auteur :** Anass Lazar  
**Branche :** feature/monitoring  
**Projet :** BiblioCloud  
**Date des tests :** 13 décembre 2026

### 1. Objectifs

- Vérifier la disponibilité de la plateforme.
- Évaluer les performances de Google Cloud CDN.
- Analyser les réponses Cache HIT et Cache MISS.
- Vérifier la restriction d'accès au bucket Cloud Storage.
- Automatiser les tests avec Python.

### 2. Résultats obtenus

| Indicateur | Résultat |
|---|---:|
| Nombre total de tests HTTP | 23 |
| Nombre de requêtes CDN | 20 |
| Cache HIT probable | 19 |
| Cache MISS probable | 1 |
| Cache Hit Ratio estimé | 95 % |
| Temps total moyen HIT | 92,17 ms |
| Temps total médian HIT | 86,87 ms |
| Temps total MISS observé | 185,85 ms |
| Temps économisé | 93,68 ms |
| Réduction observée du temps total | 50,41 % |

### 3. Tests fonctionnels et de sécurité

| Test | Code HTTP | Résultat |
|---|---:|---|
| Disponibilité du catalogue | 200 | Réussi |
| Requête PDF via CDN | 200 | Réussi |
| Accès anonyme direct au bucket | 403 | Accès refusé |
| Objet inexistant | 404 | Erreur attendue |

### 4. Analyse des performances

Les résultats expérimentaux montrent que les réponses identifiées comme Cache HIT présentent un temps total moyen inférieur au temps mesuré lors du Cache MISS.

La réduction observée du temps total est de 50,41 %.

### 5. Fichiers livrés

- monitor.py : automatisation des tests HTTP.
- results.csv : résultats expérimentaux bruts.
- Monitoring_BiblioCloud.xlsx : analyse statistique et graphiques.
- README.md : documentation technique.

### 6. Limites expérimentales

Le taux de HIT de 95 % concerne uniquement les 20 requêtes CDN réalisées pendant cette expérience.

La comparaison repose sur 19 HIT probables et un seul MISS probable. La classification repose sur l'en-tête HTTP Age et doit être confirmée par les journaux Google Cloud.

La réponse PDF testée possède une taille de 715 octets. Des tests sur des fichiers plus volumineux sont nécessaires.

Cette expérience compare les réponses HIT et MISS via le CDN et non deux architectures distinctes avec et sans CDN.

### 7. Conclusion

Les tests confirment la disponibilité de la plateforme et le refus d'accès anonyme direct à l'objet testé dans le bucket privé.

Les mesures indiquent un bénéfice potentiel du cache CDN. Des mesures complémentaires permettront de confirmer ce gain de performance.