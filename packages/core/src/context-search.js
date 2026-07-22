import fs from "node:fs";
import path from "node:path";
import { buildBM25Index } from "./bm25.js";

const CONTEXT_DIR = ".token-manager/context";

/**
 * Reconstruit un document par fichier à partir des .md de modules déjà écrits sur disque.
 * Pas besoin de re-parser le code source : on indexe directement le résumé compact
 * (description, exports, routes) — c'est justement ce qui doit rester pertinent et court.
 */
function buildSearchDocs(repoPath) {
  const contextDir = path.join(repoPath, CONTEXT_DIR);
  const manifestPath = path.join(contextDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) return [];
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

  const docs = [];
  for (const [modulePath, entry] of Object.entries(manifest.modules)) {
    const filePath = path.join(contextDir, entry.file);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf-8");
    const sections = content.split(/\n(?=## )/g);
    for (const section of sections) {
      if (!section.startsWith("## ")) continue;
      const fileLabel = section.split("\n")[0].replace(/^##\s*/, "").trim();
      docs.push({ id: `${modulePath}::${fileLabel}`, modulePath, fileLabel, text: section });
    }
  }
  return docs;
}

/**
 * Recherche en langage naturel sur le contexte déjà généré (BM25, aucun appel réseau).
 * Retourne les fichiers/modules les plus pertinents plutôt que d'obliger le modèle
 * à deviner quel module explorer via get_module.
 */
export function searchContext(repoPath, query, topK = 5) {
  const docs = buildSearchDocs(repoPath);
  if (docs.length === 0) return { results: [], indexed: 0 };
  const index = buildBM25Index(docs);
  const results = index.search(query, topK).map((r) => ({
    module: r.modulePath,
    file: r.fileLabel,
    score: Math.round(r.score * 100) / 100,
    excerpt: r.text.trim(),
  }));
  return { results, indexed: docs.length };
}
