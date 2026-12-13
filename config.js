window.BIBLIOCLOUD_CONFIG = {
  // Distribution Cloud CDN (load balancer global externe).
  cloudFrontBaseUrl: "http://136.82.202.219",
  // Utilisée uniquement pour le test d'accès direct dans l'inspecteur CDN.
  // Bucket privé : doit renvoyer 403 AccessDenied.
  s3DirectBaseUrl: "https://storage.googleapis.com/bibliocloud-cours-prive"
};
