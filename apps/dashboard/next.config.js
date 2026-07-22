/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdf-parse et mammoth font des require() dynamiques internes que le bundler
  // webpack casse s'il essaie de les regrouper — on les garde en dépendance
  // Node native, chargée normalement à l'exécution côté serveur.
  serverExternalPackages: ["pdf-parse", "mammoth"],
};

module.exports = nextConfig;
