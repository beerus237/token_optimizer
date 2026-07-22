import fs from "node:fs";
import path from "node:path";

const IGNORE_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", "coverage",
  ".turbo", ".cache", "out", "vendor", ".venv", "__pycache__",
  // Laravel / PHP : dossiers générés ou runtime, jamais du code utile
  "storage",
]);

// Sous-chemins à ignorer même quand le dossier parent (ex: "bootstrap") garde des fichiers utiles
const IGNORE_SUBPATHS = ["bootstrap/cache", "public/build", "public/hot"];

const IGNORE_FILE_EXT = new Set([
  ".lock", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".woff",
  ".woff2", ".ttf", ".zip", ".map", ".min.js",
]);

const IGNORE_FILES = new Set([
  "package-lock.json", "pnpm-lock.yaml", "yarn.lock", ".DS_Store",
]);

function shouldIgnore(name, isDir) {
  if (isDir) return IGNORE_DIRS.has(name) || name.startsWith(".");
  if (IGNORE_FILES.has(name)) return true;
  const ext = path.extname(name);
  return IGNORE_FILE_EXT.has(ext);
}

/**
 * Construit un arbre { path, type, children } en ignorant le bruit habituel.
 * Ne descend pas dans les dossiers ignorés (perf).
 */
export function walkRepo(rootPath, currentPath = rootPath) {
  const name = path.basename(currentPath);
  const stat = fs.statSync(currentPath);

  if (stat.isDirectory()) {
    if (currentPath !== rootPath && shouldIgnore(name, true)) return null;
    const relPath = path.relative(rootPath, currentPath).split(path.sep).join("/");
    if (IGNORE_SUBPATHS.includes(relPath)) return null;
    const entries = fs.readdirSync(currentPath);
    const children = entries
      .map((entry) => walkRepo(rootPath, path.join(currentPath, entry)))
      .filter(Boolean);
    return {
      path: path.relative(rootPath, currentPath) || ".",
      type: "dir",
      children,
    };
  }

  if (shouldIgnore(name, false)) return null;
  return {
    path: path.relative(rootPath, currentPath),
    type: "file",
  };
}

/** Aplatit l'arbre en liste de chemins de fichiers */
export function flattenFiles(tree, acc = []) {
  if (tree.type === "file") {
    acc.push(tree.path);
  } else {
    for (const child of tree.children) flattenFiles(child, acc);
  }
  return acc;
}

/** Regroupe les fichiers par dossier immédiat (= "module") */
export function groupByModule(filePaths) {
  const modules = new Map();
  for (const filePath of filePaths) {
    const dir = path.dirname(filePath) === "." ? "(racine)" : path.dirname(filePath);
    if (!modules.has(dir)) modules.set(dir, []);
    modules.get(dir).push(filePath);
  }
  return modules;
}
