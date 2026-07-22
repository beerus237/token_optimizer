#!/usr/bin/env node
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerTools } from "./tools.js";

const PORT = process.env.PORT || 3333;
// Clés autorisées, séparées par des virgules (ex: "cle-alice,cle-bob").
// Vide = pas d'auth (à réserver au développement local uniquement, jamais en prod).
const API_KEYS = (process.env.TOKEN_MANAGER_API_KEYS || "").split(",").map((k) => k.trim()).filter(Boolean);

const app = express();
app.use(express.json({ limit: "10mb" }));

function checkAuth(req, res) {
  if (API_KEYS.length === 0) return true; // dev local sans clé configurée
  const header = req.headers.authorization || "";
  const key = header.replace(/^Bearer\s+/i, "");
  if (API_KEYS.includes(key)) return true;
  res.status(401).json({
    jsonrpc: "2.0",
    error: { code: -32001, message: "Clé API invalide ou manquante (header Authorization: Bearer <clé>)" },
    id: null,
  });
  return false;
}

// Mode stateless : une instance McpServer par requête. Plus simple à déployer
// derrière un load balancer (pas d'affinité de session à gérer), au prix de
// reconstruire le serveur à chaque appel — négligeable ici car les tools sont
// de simples wrappers autour de packages/core, pas d'état lourd en mémoire.
app.post("/mcp", async (req, res) => {
  if (!checkAuth(req, res)) return;
  try {
    const server = new McpServer({ name: "token-manager", version: "0.1.0" });
    registerTools(server);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
    res.on("close", () => { transport.close(); server.close(); });
  } catch (err) {
    console.error("Erreur MCP:", err);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Erreur interne" }, id: null });
    }
  }
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`MCP hébergé sur le port ${PORT} (auth: ${API_KEYS.length ? "activée" : "DÉSACTIVÉE — dev only"})`);
});
