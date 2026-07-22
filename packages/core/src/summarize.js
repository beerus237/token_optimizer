import fs from "node:fs";
import path from "node:path";

const MAX_FILE_BYTES = 200_000; // fichiers plus gros = résumé tronqué seulement

const LANG_BY_EXT = {
  ".js": "javascript", ".jsx": "javascript", ".ts": "typescript",
  ".tsx": "typescript", ".py": "python", ".go": "go", ".rs": "rust",
  ".java": "java", ".rb": "ruby", ".php": "php", ".md": "markdown",
  ".json": "json", ".yml": "yaml", ".yaml": "yaml", ".vue": "vue",
};

const EXPORT_PATTERNS = {
  javascript: [
    /export\s+default\s+(?:async\s+)?function\s+(\w+)/g,
    /export\s+(?:async\s+)?function\s+(\w+)/g,
    /export\s+class\s+(\w+)/g,
    /export\s+const\s+(\w+)/g,
    /export\s+\{([^}]+)\}/g,
  ],
  typescript: [
    /export\s+default\s+(?:async\s+)?function\s+(\w+)/g,
    /export\s+(?:async\s+)?function\s+(\w+)/g,
    /export\s+class\s+(\w+)/g,
    /export\s+interface\s+(\w+)/g,
    /export\s+type\s+(\w+)/g,
    /export\s+const\s+(\w+)/g,
    /export\s+\{([^}]+)\}/g,
  ],
  python: [
    /^def\s+(\w+)\(/gm,
    /^class\s+(\w+)/gm,
  ],
  php: [
    /(?:public|protected|private)\s+(?:static\s+)?function\s+(\w+)\s*\(/g,
    /^\s*function\s+(\w+)\s*\(/gm,
    /class\s+(\w+)/g,
    /trait\s+(\w+)/g,
    /interface\s+(\w+)/g,
  ],
  vue: [
    /function\s+(\w+)\s*\(/g,
    /const\s+(\w+)\s*=\s*(?:ref|reactive|computed)\(/g,
    /export\s+default\s+\{/g,
  ],
};

function detectLanguage(filePath) {
  return LANG_BY_EXT[path.extname(filePath)] || "text";
}

function extractExports(content, language) {
  const patterns = EXPORT_PATTERNS[language];
  const names = new Set();
  if (patterns) {
    for (const re of patterns) {
      for (const match of content.matchAll(re)) {
        const raw = match[1];
        if (!raw) continue;
        raw.split(",").forEach((n) => {
          const clean = n.trim().split(" as ")[0].trim();
          if (clean) names.add(clean);
        });
      }
    }
  }
  if (language === "vue") {
    if (/<script\s+setup/.test(content)) names.add("(script setup / composition API)");
    if (/defineProps/.test(content)) names.add("props (defineProps)");
    if (/defineEmits/.test(content)) names.add("emits (defineEmits)");
  }
  return [...names];
}

const ROUTE_PATTERN = /Route::(get|post|put|patch|delete|any|resource)\(\s*['"]([^'"]+)['"]/g;

function extractRoutes(content) {
  const routes = [];
  for (const match of content.matchAll(ROUTE_PATTERN)) {
    routes.push(`${match[1].toUpperCase()} ${match[2]}`);
  }
  return routes;
}

function firstDocComment(content) {
  const blockMatch = content.match(/\/\*\*?([\s\S]*?)\*\//);
  if (blockMatch) {
    return blockMatch[1].replace(/\n\s*\*\s?/g, " ").trim().slice(0, 200);
  }
  const lineMatch = content.match(/^(?:\/\/|#)\s?(.+)$/m);
  return lineMatch ? lineMatch[1].trim().slice(0, 200) : null;
}

/**
 * Résumé heuristique d'un fichier : langage, exports détectés,
 * commentaire d'intro éventuel, taille. Pas d'appel LLM — rapide et gratuit.
 */
export function summarizeFile(absolutePath, relativePath) {
  const stat = fs.statSync(absolutePath);
  const language = detectLanguage(relativePath);

  if (stat.size > MAX_FILE_BYTES) {
    return { path: relativePath, language, lines: null, exports: [], intro: null, truncated: true };
  }

  let content = "";
  try {
    content = fs.readFileSync(absolutePath, "utf-8");
  } catch {
    return { path: relativePath, language, lines: null, exports: [], intro: null, binary: true };
  }

  return {
    path: relativePath,
    language,
    lines: content.split("\n").length,
    exports: extractExports(content, language),
    routes: language === "php" ? extractRoutes(content) : [],
    intro: firstDocComment(content),
    truncated: false,
  };
}
