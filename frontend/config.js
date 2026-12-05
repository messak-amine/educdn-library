/**
 * Configuration centrale de la branche feature/frontend.
 *
 * - Lorsque le frontend est hébergé directement sur CloudFront (même origine),
 *   laissez `cloudFrontBaseUrl` vide ("") pour utiliser les chemins relatifs.
 * - Pour tester depuis un autre domaine ou en local vers votre distribution AWS,
 *   renseignez l'URL complète sans slash final (ex: "https://d123456abcdef8.cloudfront.net").
 * - `s3DirectBaseUrl` sert uniquement au test de démonstration prouvant que
 *   l'accès direct au bucket S3 privé est refusé (HTTP 403 AccessDenied).
 */
window.BIBLIOCLOUD_CONFIG = {
  appName: "BiblioCloud",
  subtitle: "Bibliothèque de supports de cours · Master S3",
  cloudFrontBaseUrl: "",
  s3DirectBaseUrl: "https://bibliocloud-cours-prive.s3.eu-west-3.amazonaws.com",
  coursesManifestPath: "data/courses.json",
  defaultCourseFile: "pdfs/cloud-01-s3-cloudfront-oac.pdf"
};
