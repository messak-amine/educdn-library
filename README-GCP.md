# BiblioCloud — Déploiement Google Cloud (branche feature/cdn)

> L'architecture demandée était AWS S3 + CloudFront. La création du compte AWS a échoué à la vérification téléphonique (Error 83740, aucun SMS reçu, compte non activé). Le déploiement a donc été réalisé sur Google Cloud avec la même architecture : bucket privé + CDN + accès restreint à l'origine.

## Architecture déployée

```text
Navigateur → Cloud CDN (load balancer global externe educdn-lb, 136.82.202.219)
           → backend bucket bibliocloud-backend (Cloud CDN activé, Force cache all, TTL 3600 s)
           → bucket Cloud Storage privé bibliocloud-cours-prive (europe-west9 Paris, Standard)
```

Site en ligne : http://136.82.202.219/index.html

## Correspondance AWS → Google Cloud

| AWS (demandé) | Google Cloud (déployé) |
|---|---|
| Bucket S3 privé | Bucket Cloud Storage `bibliocloud-cours-prive`, Public access prevention = Enforced, accès Uniform |
| CloudFront | Cloud CDN sur backend bucket, via load balancer global externe `educdn-lb` |
| OAC (Origin Access Control) | Compte de service du load balancer `service-<PROJECT_NUMBER>@https-lb.iam.gserviceaccount.com` avec le rôle `Storage Object Viewer` sur le bucket |
| X-Cache: Miss / Hit | En-tête `Age` : absent à la première requête (Miss), présent ensuite (Hit) |
| Accès direct S3 refusé (403) | Accès direct au bucket refusé : `403 AccessDenied`, `storage.objects.get` denied |

## Contenu publié

Contenu du dossier `public/` publié à la racine du bucket : `index.html`, `config.js`, `css/`, `js/`, `data/catalog.json`, `supports/` (22 PDF, 6 modules).

`public/config.js` :

```js
window.BIBLIOCLOUD_CONFIG = {
  cloudFrontBaseUrl: "http://136.82.202.219",
  s3DirectBaseUrl: "https://storage.googleapis.com/bibliocloud-cours-prive"
};
```

## Vérifications (12/12/2026)

1. Catalogue via CDN : `GET http://136.82.202.219/index.html` → **200 OK**, 22 supports, 6 modules.
2. PDF via CDN, deux requêtes successives (page Démo CDN, paramètre `demo` unique) :
   - Requête 1 : **200 OK**, `Age` absent, 138 ms → Miss
   - Requête 2 : **200 OK**, `Age: 0`, 90 ms → Hit
3. Même PDF en accès direct au bucket :
   `GET https://storage.googleapis.com/bibliocloud-cours-prive/supports/Big%20Data/Cours/Introduction%20au%20Big%20Data.pdf`
   → **403 AccessDenied** (`Anonymous caller does not have storage.objects.get access`).

Commandes équivalentes :

```sh
curl -sS -D - -o /dev/null 'http://136.82.202.219/supports/Big%20Data/Cours/Introduction%20au%20Big%20Data.pdf'
curl -i 'https://storage.googleapis.com/bibliocloud-cours-prive/supports/Big%20Data/Cours/Introduction%20au%20Big%20Data.pdf'
```

Après chaque mise à jour de fichier dans le bucket, invalider le cache : Load balancing → `educdn-lb` → Cache invalidation → Path `/*`.

## Captures à joindre

- Catalogue en ligne (22 supports)
- Page Démo CDN : requêtes 1 et 2 (Age absent puis Age 0)
- Accès direct au bucket : 403 AccessDenied
- Bucket `bibliocloud-cours-prive` : Not public, europe-west9
- Load balancer `educdn-lb` : backend bucket, Cloud CDN Enabled
