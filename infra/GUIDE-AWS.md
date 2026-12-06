# Guide pas à pas — Déploiement réel sur AWS (S3 + CloudFront)

Ce guide explique comment déployer **`frontend/`** sur un vrai compte AWS pour réaliser la branche **`feature/cdn`** et valider tous les critères du **Mini-projet N° 2**.

---

## Étape 0 : Obtenir un accès AWS (gratuit pour étudiant)

Vous avez deux possibilités :
1. **AWS Academy Learner Lab** (recommandé si votre université/professeur vous donne un accès) : aucune carte bancaire requise, cliquez simplement sur **Start Lab** puis sur le bouton vert **AWS** pour ouvrir la Console.
2. **Compte AWS Free Tier personnel** : inscrivez-vous sur [aws.amazon.com/free](https://aws.amazon.com/free). S3 (5 Go) et CloudFront (1 To/mois gratuit) sont inclus dans l'offre gratuite / *Always Free*.

---

## Étape 1 : Créer l'infrastructure sur la Console AWS

### Méthode rapide (recommandée) : via AWS CloudFormation (1 fichier)
1. Ouvrez la **Console AWS** → recherchez **CloudFormation**.
2. Cliquez sur **Create stack** → **With new resources (standard)**.
3. Choisissez **Upload a template file** et sélectionnez [`infra/cloudfront-template.yaml`](cloudfront-template.yaml).
4. Donnez un nom de stack (ex. `bibliocloud-cdn`) → **Next** → **Next** → cochez *Acknowledge* si demandé → **Submit**.
5. Patientez 3 à 5 minutes jusqu'au statut `CREATE_COMPLETE`.
6. Dans l'onglet **Outputs**, notez :
   - `BucketName`
   - `S3DirectBaseUrl`
   - `CloudFrontUrl`

### Méthode manuelle (Console S3 + CloudFront)
Si vous préférez tout faire à la main dans la Console :
1. **Bucket S3 privé** :
   - Service **S3** → **Create bucket** (ex. `bibliocloud-cours-master-s3`, région `eu-west-3`).
   - Laissez **Block all public access** activé (toutes les 4 cases cochées).
   - Créez le bucket.
2. **Distribution CloudFront + OAC** :
   - Service **CloudFront** → **Create distribution**.
   - **Origin domain** : sélectionnez votre bucket S3.
   - **Origin access** : choisissez **Origin access control settings (recommended)** → **Create new OAC** (laissez *Sign requests* par défaut).
   - **Viewer protocol policy** : **Redirect HTTP to HTTPS**.
   - **Cache policy** : **CachingOptimized**.
   - **Default root object** (en bas) : saisissez `index.html`.
   - Cliquez sur **Create distribution**, puis copiez la **Bucket Policy** proposée dans la bannière bleue (ou utilisez [`infra/s3-bucket-policy-oac.json`](s3-bucket-policy-oac.json)) et collez-la dans **S3 → votre bucket → Permissions → Bucket policy**.

---

## Étape 2 : Envoyer le dossier `frontend/` dans S3

1. Ouvrez votre bucket dans la Console **S3**.
2. Cliquez sur **Upload**.
3. Glissez-déposez **le contenu** du dossier `frontend/` (pas le dossier `frontend/` lui-même, mais directement `index.html`, `config.js`, `css/`, `js/`, `data/`, `pdfs/`) pour que `index.html` soit à la racine du bucket.
4. Avant ou après l'envoi, modifiez [`frontend/config.js`](../frontend/config.js) en remplaçant `s3DirectBaseUrl` par votre vraie URL S3 (ex. `https://votre-bucket.s3.eu-west-3.amazonaws.com`), puis ré-envoyez `config.js`.
   - Laissez `cloudFrontBaseUrl: ""` car le site est hébergé directement sur CloudFront.

---

## Étape 3 : Tester et démontrer devant le professeur

### 1. En ligne de commande (preuve officielle `Miss` → `Hit` et `403`)
Depuis `educdn-library/`, exécutez le script [`infra/verify-cdn.ps1`](verify-cdn.ps1) avec vos vraies URLs :

```powershell
.\infra\verify-cdn.ps1 `
  -CloudFrontUrl "https://VOTRE-ID.cloudfront.net" `
  -S3Url "https://VOTRE-BUCKET.s3.eu-west-3.amazonaws.com" `
  -PdfPath "pdfs/cloud-02-tp-cdn-cache.pdf"
```

> **Astuce soutenance :** avec la politique `CachingOptimized`, CloudFront met le PDF en cache dès la première requête et ignore les paramètres `?demo=...`. Pour rejouer un vrai `Miss` puis `Hit` devant le jury :
> - soit choisissez un autre PDF de `pdfs/` pas encore ouvert (ex. `pdfs/net-01-http-cache-tls.pdf`),
> - soit créez une **Invalidation** (`/*` ou `/pdfs/*`) dans **CloudFront → Invalidations** juste avant la démo.

### 2. Dans le navigateur
- Ouvrez `https://VOTRE-ID.cloudfront.net` : toute l'interface BiblioCloud s'affiche et les PDF s'ouvrent / se téléchargent via CloudFront.
- Ouvrez l'onglet **Démo CDN** dans le menu : comme le site est sur CloudFront (même origine), le tableau lit directement `X-Cache: Miss from cloudfront` puis `Hit from cloudfront` (après invalidation ou sur un PDF neuf), et le test S3 direct prouve le refus d'accès.
- Ouvrez `https://VOTRE-BUCKET.s3.eu-west-3.amazonaws.com/pdfs/cloud-01-s3-cloudfront-oac.pdf` dans un onglet : S3 affiche `<Code>AccessDenied</Code>`.
