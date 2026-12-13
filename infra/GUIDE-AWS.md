# Variante AWS avec Amazon S3 et CloudFront

Le site de l’équipe est hébergé sur [Google Cloud](../README.md). Cette variante décrit comment distribuer les mêmes fichiers statiques avec CloudFront et un bucket S3 privé. Elle reste indépendante du déploiement universitaire. Vérifiez les permissions et les tarifs de votre compte ou de votre laboratoire AWS avant de créer des ressources.

## Créer l’infrastructure

Choisissez une seule des deux méthodes.

### Avec CloudFormation

1. Dans **CloudFormation**, sélectionnez **Create stack** puis **With new resources (standard)**.
2. Choisissez **Upload a template file** et importez [cloudfront-template.yaml](cloudfront-template.yaml).
3. Nommez la pile, par exemple `bibliocloud-cdn`, vérifiez les paramètres et validez.
4. Une fois le statut `CREATE_COMPLETE` atteint, relevez `BucketName`, `S3DirectBaseUrl`, `CloudFrontUrl` et `CloudFrontDistributionId` dans **Outputs**.

### Depuis les consoles S3 et CloudFront

1. Créez un bucket S3 avec un nom unique, par exemple dans la région `eu-west-3`. Gardez les quatre options **Block all public access** activées.
2. Dans **CloudFront**, créez une distribution et sélectionnez le bucket S3 comme origine, avec son point d’accès REST. Activez **Origin Access Control** (OAC) avec **Sign requests**.
3. Choisissez **Redirect HTTP to HTTPS**, la politique de cache **CachingOptimized** et l’objet racine `index.html`.
4. Autorisez la distribution à lire les objets dans les permissions du bucket. Utilisez la politique proposée par CloudFront ou adaptez le [modèle de politique S3](s3-bucket-policy-oac.json) en remplaçant le nom du bucket, l’identifiant du compte et celui de la distribution. La condition `AWS:SourceArn` limite cet accès à la distribution choisie.

## Publier une copie du site

Préparez une copie de [`public/`](../public/) pour cet essai. Dans sa copie de [`config.js`](../public/config.js), laissez `cdnBaseUrl` vide pour utiliser l’origine du site et indiquez l’URL régionale du bucket S3 dans `bucketBaseUrl`. Ces paramètres servent à la démo. Les textes et le schéma de l’application décrivent toujours Google Cloud.

Dans **S3 → Upload**, envoyez le **contenu** de cette copie à la racine du bucket. Vérifiez la présence de `index.html`, `favicon.ico`, `config.js`, `css/styles.css`, `js/app.js`, `data/catalog.json` et de toute l’arborescence `supports/`. Conservez les noms des fichiers et des dossiers, y compris les accents et les espaces.

## Vérifier les réponses

Ouvrez l’URL HTTPS de la distribution et consultez un PDF du catalogue. Sous Windows, depuis la racine du dépôt, lancez [verify-cdn.ps1](verify-cdn.ps1) avec les URL de cette distribution et de son bucket.

```powershell
.\infra\verify-cdn.ps1 `
  -CloudFrontUrl "https://VOTRE-ID.cloudfront.net" `
  -S3Url "https://VOTRE-BUCKET.s3.eu-west-3.amazonaws.com" `
  -PdfPath "supports/Big Data/Cours/Introduction au Big Data.pdf"
```

Le script envoie deux requêtes `HEAD` à CloudFront puis une requête anonyme au même objet sur S3. Donnez un chemin de [`catalog.json`](../public/data/catalog.json) sans encodage préalable.

- Via CloudFront, vérifiez le statut `200`, le type `application/pdf` et les en-têtes `X-Cache`, `Age` et `X-Amz-Cf-Pop`. Un objet déjà en cache peut produire un `Hit` dès la première requête. La politique **CachingOptimized** ignore les paramètres de requête dans la clé de cache.
- En accès direct, un statut `403` est attendu pour un objet privé. Si le navigateur bloque la lecture de la réponse à cause de CORS, vérifiez le statut avec le script. Une erreur CORS seule ne démontre pas un refus d’accès.
