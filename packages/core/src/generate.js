import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { walkRepo, flattenFiles, groupByModule } from "./walker.js";
import { summarizeFile } from "./summarize.js";
import { countTokens } from "./tokens.js";
import { enrichSummary } from "./enrich.js";

const CONTEXT_DIR = ".token-manager/context";

function hashContent(str) {
  return crypto.createHash("sha1").update(str).digest("hex").slice(0, 12);
}

function isGenericMarker(name) {
  return name.startsWith("(") || name.startsWith("props (") || name.startsWith("emits (");
}

// Dans l'index (vue d'ensemble), on privilégie les vrais noms de fonctions/classes ;
// les marqueurs génériques ("(script setup...)", "props (defineProps)") n'ont d'intérêt
// que dans le détail du module, pas dans le résumé haut niveau.
function pickMeaningfulExports(allExports) {
  const meaningful = allExports.filter((n) => !isGenericMarker(n));
  return (meaningful.length ? meaningful : allExports).slice(0, 5);
}

function moduleSlug(modulePath) {
  return modulePath === "(racine)" ? "_root" : modulePath.replace(/[\\/]/g, "__");
}

function renderModuleMarkdown(modulePath, fileSummaries) {
  const lines = [`# Module: ${modulePath}`, ""];
  for (const s of fileSummaries) {
    lines.push(`## ${s.path}`);
    lines.push(`- langage: ${s.language}`);
    if (s.binary) { lines.push("- fichier binaire ou illisible, ignoré", ""); continue; }
    if (s.truncated) { lines.push("- fichier volumineux, contenu non détaillé", ""); continue; }
    if (s.lines != null) lines.push(`- lignes: ${s.lines}`);
    if (s.intro) lines.push(`- description: ${s.intro}`);
    if (s.exports.length) lines.push(`- exports: ${s.exports.join(", ")}`);
    if (s.routes && s.routes.length) lines.push(`- routes: ${s.routes.join(", ")}`);
    lines.push("");
  }
  return lines.join("\n");
}

function renderIndexMarkdown(repoName, moduleEntries) {
  const lines = [
    `# ${repoName} — index de contexte`,
    "",
    "Vue d'ensemble compacte du projet. Pour le détail d'un module, charger son fichier via `get_module(<chemin_module>)`.",
    "",
    "## Modules",
    "",
  ];
  for (const m of moduleEntries) {
    const parts = [`${m.fileCount} fichier(s)`, `~${m.tokens} tokens de détail`];
    if (m.topExports.length) parts.push(`exports clés: ${m.topExports.join(", ")}`);
    if (m.topRoutes.length) parts.push(`routes: ${m.topRoutes.join(", ")}`);
    if (!m.topExports.length && !m.topRoutes.length) parts.push("exports clés: aucun détecté");
    lines.push(`- **${m.modulePath}** — ${parts.join(" — ")}`);
  }
  return lines.join("\n");
}

/**
 * Génère (ou régénère de façon incrémentale) le contexte compact d'un repo.
 * options.llmConfig (optionnel) : { url, model, apiKey? } — voir enrich.js.
 * Sans llmConfig, comportement 100% heuristique et gratuit (inchangé).
 * Retourne un résumé : chemins générés, tokens avant/après, modules mis à jour.
 */
export async function generateContext(repoPath, options = {}) {
  const { llmConfig } = options;
  const repoName = path.basename(path.resolve(repoPath));
  const tree = walkRepo(repoPath);
  const files = flattenFiles(tree);
  const modules = groupByModule(files);

  const contextDir = path.join(repoPath, CONTEXT_DIR);
  const modulesDir = path.join(contextDir, "modules");
  fs.mkdirSync(modulesDir, { recursive: true });

  const manifestPath = path.join(contextDir, "manifest.json");
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, "utf-8"))
    : { modules: {} };

  let rawTokensTotal = 0;
  let compactTokensTotal = 0;
  const updatedModules = [];
  const indexEntries = [];

  for (const [modulePath, filePaths] of modules) {
    let summaries = filePaths.map((f) => summarizeFile(path.join(repoPath, f), f));
    const rawConcat = summaries
      .map((s) => { try { return fs.readFileSync(path.join(repoPath, s.path), "utf-8"); } catch { return ""; } })
      .join("\n");
    const rawHash = hashContent(rawConcat);
    rawTokensTotal += countTokens(rawConcat);

    const cached = manifest.modules[modulePath];
    const slug = moduleSlug(modulePath);
    const modFilePath = path.join(modulesDir, `${slug}.md`);
    const hasChanged = !(cached && cached.hash === rawHash && fs.existsSync(modFilePath));

    let moduleMarkdown;
    if (!hasChanged) {
      moduleMarkdown = fs.readFileSync(modFilePath, "utf-8"); // pas de changement, on réutilise
    } else {
      // L'enrichissement LLM ne tourne que sur les fichiers qui ont réellement changé —
      // c'est ce qui rend son coût négligeable même avec un modèle payant.
      if (llmConfig) {
        summaries = await Promise.all(summaries.map(async (s) => {
          if (s.binary || s.truncated) return s;
          let content = "";
          try { content = fs.readFileSync(path.join(repoPath, s.path), "utf-8"); } catch { /* ignore */ }
          return enrichSummary(s, content, llmConfig);
        }));
      }
      moduleMarkdown = renderModuleMarkdown(modulePath, summaries);
      fs.writeFileSync(modFilePath, moduleMarkdown, "utf-8");
      updatedModules.push(modulePath);
    }

    const tokens = countTokens(moduleMarkdown);
    compactTokensTotal += tokens;
    manifest.modules[modulePath] = { hash: rawHash, tokens, file: `modules/${slug}.md` };

    const topExports = pickMeaningfulExports(summaries.flatMap((s) => s.exports));
    const topRoutes = summaries.flatMap((s) => s.routes || []).slice(0, 5);
    indexEntries.push({ modulePath, fileCount: filePaths.length, tokens, topExports, topRoutes });
  }

  const indexMarkdown = renderIndexMarkdown(repoName, indexEntries);
  fs.writeFileSync(path.join(contextDir, "index.md"), indexMarkdown, "utf-8");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");

  const indexTokens = countTokens(indexMarkdown);
  const result = {
    repoName,
    contextDir,
    updatedModules,
    moduleCount: modules.size,
    fileCount: files.length,
    tokens: {
      raw: rawTokensTotal,
      compact: compactTokensTotal + indexTokens,
      savedPercent: rawTokensTotal > 0
        ? Math.round((1 - (compactTokensTotal + indexTokens) / rawTokensTotal) * 100)
        : 0,
    },
  };

  appendStatsEntry(contextDir, result);
  return result;
}

/** Ajoute une entrée au journal de stats (tokens économisés dans le temps, gratuit et local). */
function appendStatsEntry(contextDir, result) {
  const statsPath = path.join(contextDir, "stats.jsonl");
  const entry = {
    timestamp: new Date().toISOString(),
    repoName: result.repoName,
    fileCount: result.fileCount,
    tokensRaw: result.tokens.raw,
    tokensCompact: result.tokens.compact,
    savedPercent: result.tokens.savedPercent,
  };
  fs.appendFileSync(statsPath, JSON.stringify(entry) + "\n", "utf-8");
}

/** Lit l'historique des analyses (tokens économisés au fil du temps) pour un repo. */
export function readStats(repoPath) {
  const statsPath = path.join(repoPath, CONTEXT_DIR, "stats.jsonl");
  if (!fs.existsSync(statsPath)) return { runs: [], totalTokensSaved: 0 };
  const runs = fs.readFileSync(statsPath, "utf-8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const totalTokensSaved = runs.reduce((sum, r) => sum + Math.max(0, r.tokensRaw - r.tokensCompact), 0);
  return { runs, totalTokensSaved };
}

/** Lit l'index.md déjà généré (sans régénérer). */
export function readIndex(repoPath) {
  const p = path.join(repoPath, CONTEXT_DIR, "index.md");
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, "utf-8");
}

/** Lit le .md d'un module précis (sans régénérer). */
export function readModule(repoPath, modulePath) {
  const manifestPath = path.join(repoPath, CONTEXT_DIR, "manifest.json");
  if (!fs.existsSync(manifestPath)) return null;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  const entry = manifest.modules[modulePath];
  if (!entry) return null;
  const filePath = path.join(repoPath, CONTEXT_DIR, entry.file);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, "utf-8");
}
