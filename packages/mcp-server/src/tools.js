import { z } from "zod";
import path from "node:path";
import {
  generateContext,
  readIndex,
  readModule,
  countTokens,
  searchContext,
  convertDocument,
  compressText,
  readStats,
} from "@token-manager/core";

/**
 * Enregistre tous les tools sur une instance McpServer donnée.
 * Partagé entre le transport stdio (local, Claude Code/Desktop) et le transport
 * HTTP (hébergé) pour ne jamais dupliquer la logique des deux côtés.
 */
export function registerTools(server) {
  server.tool(
    "analyze_repo",
    "Analyse un repo/dossier de code et génère (ou régénère de façon incrémentale) son contexte compact en .md. À appeler avant get_context_pack la première fois, ou après des changements importants.",
    { repoPath: z.string().describe("Chemin absolu ou relatif du repo à analyser") },
    async ({ repoPath }) => {
      const result = await generateContext(path.resolve(repoPath));
      return {
        content: [{
          type: "text",
          text: [
            `Repo analysé: ${result.repoName}`,
            `Fichiers: ${result.fileCount}, modules: ${result.moduleCount}`,
            `Tokens bruts estimés: ${result.tokens.raw}`,
            `Tokens du contexte compact: ${result.tokens.compact}`,
            `Économie: ${result.tokens.savedPercent}%`,
            `Modules régénérés: ${result.updatedModules.join(", ") || "aucun (cache intact)"}`,
          ].join("\n"),
        }],
      };
    }
  );

  server.tool(
    "get_context_pack",
    "Récupère l'index de contexte compact (index.md) d'un repo déjà analysé. Contient une vue d'ensemble légère et la liste des modules disponibles via get_module.",
    { repoPath: z.string() },
    async ({ repoPath }) => {
      const resolved = path.resolve(repoPath);
      const index = readIndex(resolved);
      if (!index) {
        return {
          content: [{ type: "text", text: "Aucun contexte trouvé. Appeler analyze_repo d'abord." }],
          isError: true,
        };
      }
      return { content: [{ type: "text", text: index }] };
    }
  );

  server.tool(
    "get_module",
    "Récupère le détail condensé d'un module précis (un dossier) du repo — à utiliser après avoir consulté get_context_pack pour approfondir un module qui semble pertinent.",
    { repoPath: z.string(), modulePath: z.string().describe("Chemin du module tel qu'affiché dans l'index, ex: 'src' ou '(racine)'") },
    async ({ repoPath, modulePath }) => {
      const resolved = path.resolve(repoPath);
      const mod = readModule(resolved, modulePath);
      if (!mod) {
        return {
          content: [{ type: "text", text: `Module '${modulePath}' introuvable. Vérifier le chemin dans get_context_pack.` }],
          isError: true,
        };
      }
      return { content: [{ type: "text", text: mod }] };
    }
  );

  server.tool(
    "estimate_tokens",
    "Estime le nombre de tokens d'un texte donné (utile avant d'envoyer un contenu volumineux à un modèle).",
    { text: z.string() },
    async ({ text }) => {
      const count = countTokens(text);
      return { content: [{ type: "text", text: `~${count} tokens` }] };
    }
  );

  server.tool(
    "search_context",
    "Recherche en langage naturel dans le contexte déjà généré d'un repo (BM25, local, gratuit). À utiliser en priorité sur get_module quand on ne sait pas exactement quel module contient l'info recherchée — ex: 'où est géré l'envoi d'email', 'validation des contributions'.",
    {
      repoPath: z.string(),
      query: z.string().describe("Requête en langage naturel, ex: 'middleware d'authentification'"),
      topK: z.number().optional().describe("Nombre de résultats (défaut 5)"),
    },
    async ({ repoPath, query, topK }) => {
      const resolved = path.resolve(repoPath);
      const { results, indexed } = searchContext(resolved, query, topK || 5);
      if (indexed === 0) {
        return {
          content: [{ type: "text", text: "Aucun contexte trouvé. Appeler analyze_repo d'abord." }],
          isError: true,
        };
      }
      if (results.length === 0) {
        return { content: [{ type: "text", text: `Aucun résultat pertinent parmi ${indexed} fichiers indexés.` }] };
      }
      const text = results
        .map((r) => `[score ${r.score}] ${r.file}\n${r.excerpt}`)
        .join("\n\n---\n\n");
      return { content: [{ type: "text", text }] };
    }
  );

  server.tool(
    "convert_document",
    "Convertit un document (.pdf, .docx, .json) en markdown condensé, exploitable directement par un modèle sans lire le format d'origine. Pour JSON, ressort la structure (clés/types) plutôt qu'un dump brut.",
    { filePath: z.string() },
    async ({ filePath }) => {
      try {
        const markdown = await convertDocument(path.resolve(filePath));
        return { content: [{ type: "text", text: markdown }] };
      } catch (err) {
        return { content: [{ type: "text", text: String(err.message || err) }], isError: true };
      }
    }
  );

  server.tool(
    "compress_text",
    "Compresse un texte long en gardant ses phrases les plus centrales (algorithme TextRank, local, gratuit, sans modèle). Utile après convert_document si le résultat reste trop long, ou sur tout texte volumineux avant de l'envoyer à un modèle.",
    {
      text: z.string(),
      targetRatio: z.number().optional().describe("Proportion de phrases à garder, ex 0.3 = 30%. Défaut 0.3."),
    },
    async ({ text, targetRatio }) => {
      const result = compressText(text, targetRatio ?? 0.3);
  server.tool(
    "get_stats",
    "Récupère l'historique des économies de tokens pour un repo déjà analysé (nombre d'analyses, total de tokens économisés dans le temps).",
    { repoPath: z.string() },
    async ({ repoPath }) => {
      const resolved = path.resolve(repoPath);
      const { runs, totalTokensSaved } = readStats(resolved);
      if (runs.length === 0) {
        return { content: [{ type: "text", text: "Aucune statistique. Appeler analyze_repo d'abord." }], isError: true };
      }
      const lines = [
        `${runs.length} analyse(s), ${totalTokensSaved.toLocaleString("fr-FR")} tokens économisés au total`,
        "",
        ...runs.slice(-10).reverse().map((r) => `- ${r.timestamp} — ${r.tokensRaw}→${r.tokensCompact} tokens (-${r.savedPercent}%)`),
      ];
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}

