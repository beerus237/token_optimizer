# Token Manager

Réduit le nombre de tokens envoyés à un modèle en transformant un repo de code
ou un document (PDF/DOCX/JSON) en fichiers markdown compacts, consommables à la
demande via MCP ou via un dashboard web mobile-first (PWA).

## Structure

```
packages/core         → pipeline d'ingestion, BM25, conversion documents, compression TextRank
packages/mcp-server    → serveur MCP local (stdio, pour Claude Code/Desktop) + hébergé (HTTP)
apps/dashboard         → dashboard Next.js mobile-first (PWA), déployable sur Vercel
```

## État d'avancement — tout ce qui suit a été testé réellement, pas juste écrit

- ✅ **MCP local (stdio)** : `analyze_repo`, `get_context_pack`, `get_module`, `estimate_tokens`,
  `search_context` (BM25), `convert_document` (PDF/DOCX/JSON), `compress_text` (TextRank),
  `get_stats` — 7 tools, testés via le protocole MCP réel (initialize + tools/list + tools/call).
- ✅ **MCP hébergé (HTTP)** : mêmes tools via `StreamableHTTPServerTransport`, auth par clé API
  testée (401 sans clé, 200 avec). `packages/mcp-server/src/server-http.js`.
- ✅ **Dashboard** : design system custom (IBM Plex Sans/Mono, palette ardoise+ambre, jauge de
  compression signature), mobile-first avec barre d'onglets bas/rail latéral desktop, PWA
  (manifest + service worker + icônes). Build de production validé, 4 pages testées en HTTP réel :
  Analyser (clone Git éphémère → stats + explorateur de modules), Rechercher (BM25 côté client),
  Convertir (upload PDF/DOCX/JSON), Historique (local au navigateur).
- ✅ **92% d'économie de tokens** mesurée sur un vrai repo Laravel/Vue de 187 fichiers.
- ⚠️ **Enrichissement LLM optionnel** (Groq/Ollama) : câblé dans `enrich.js`, non testable dans
  mon environnement (pas d'accès réseau à Groq/Hugging Face). À valider chez toi.
- ⚠️ **Dockerfiles + docker-compose** : écrits pour un déploiement hors Vercel (VPS, etc.),
  non testés (Docker indisponible dans mon bac à sable).

## Déploiement sur Vercel (dashboard)

Le dashboard est conçu pour Vercel dès le départ : `analyze_repo` sur repo **local** n'a pas
de sens en serverless (pas d'accès au disque de l'utilisateur), donc `/api/analyze` clone le
repo Git dans un dossier temporaire éphémère (`/tmp`), génère le contexte, renvoie tout au
navigateur, puis supprime le dossier — rien n'est persisté côté serveur.

```bash
cd apps/dashboard
vercel deploy
```

Aucune variable d'environnement obligatoire pour le dashboard lui-même. Limites à connaître :
- Les fonctions serverless Vercel ont un timeout par défaut (10s sur le plan gratuit, 60s sur Pro) —
  `/api/analyze` a un timeout interne de 45s sur le `git clone`, augmente le plan si tu analyses de
  gros repos.
- L'historique (`/historique`) est stocké dans le `localStorage` du navigateur, pas en base de
  données — donc local à chaque appareil. Pour un vrai historique partagé/multi-appareils il
  faudrait ajouter Vercel Postgres ou KV (non fait, décision à prendre selon ton besoin réel).

## Lancer le MCP local

```bash
npm install
```

Puis dans la config MCP de Claude Code / Claude Desktop :

```json
{
  "mcpServers": {
    "token-manager": {
      "command": "node",
      "args": ["/chemin/vers/token-manager/packages/mcp-server/src/server.js"]
    }
  }
}
```

## Lancer le MCP hébergé (HTTP)

```bash
TOKEN_MANAGER_API_KEYS="ta-cle-secrete" npm run http -w packages/mcp-server
```

## Lancer le dashboard en local

```bash
cd apps/dashboard && npm install && npm run dev
```

## search_context : trouver l'info sans deviner le module

`search_context(repoPath, "middleware d'authentification")` fait une recherche BM25 sur tous
les résumés déjà générés — utile quand on ne sait pas à l'avance dans quel module chercher.
Dans le dashboard, la page Rechercher fait exactement ça, côté client, sans appel serveur.

## Enrichissement LLM optionnel (une fois par fichier modifié, pas par requête)

```js
import { generateContext } from "@token-manager/core";

await generateContext("/chemin/vers/repo", {
  llmConfig: {
    url: "https://api.groq.com/openai/v1/chat/completions", // free tier généreux
    model: "llama-3.3-70b-versatile",
    apiKey: process.env.GROQ_API_KEY,
  },
});
```

Pour du 100% local et gratuit (Ollama) : `url: "http://localhost:11434/v1/chat/completions"`,
`model: "qwen2.5-coder:7b"`, pas d'`apiKey`.

## Prochaines étapes suggérées

1. Tester le MCP local sur tes vrais projets via Claude Code, avec de vraies questions métier.
2. Décider si l'historique doit devenir persistant côté serveur (Vercel Postgres/KV) ou rester
   local au navigateur.
3. Si le budget le permet : valider l'enrichissement LLM (Groq free tier) sur un échantillon de
   fichiers pour voir si ça vaut le coût/latence supplémentaire par rapport à l'heuristique seule.

## Lancer le MCP local

```bash
npm install
```

Puis dans la config MCP de Claude Code / Claude Desktop, ajouter :

```json
{
  "mcpServers": {
    "token-manager": {
      "command": "node",
      "args": ["/chemin/vers/token-manager/packages/mcp-server/src/server.js"]
    }
  }
}
```

Le modèle peut ensuite appeler `analyze_repo("/chemin/vers/mon/repo")` une première fois,
puis `get_context_pack(...)` et `get_module(...)` pour explorer le contexte compact
au lieu de lire les fichiers un par un.

## Lancer le dashboard

```bash
cd apps/dashboard && npm install && npm run dev
```

## Prochaines étapes suggérées

1. Tester le MCP local sur 3-4 vrais repos et comparer la qualité des réponses du modèle
   avec/sans le contexte compact (le format du .md doit rester bon avant tout le reste).
2. Affiner `summarize.js` si les résumés heuristiques (regex) manquent des cas importants
   (autres langages, patterns d'export non couverts).
3. Une fois validé : implémenter `server-http.js` (Phase 3) pour l'hébergement multi-utilisateurs
   et le webhook Git.
