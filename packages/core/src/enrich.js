/**
 * Enrichissement optionnel des résumés via un LLM, appelé UNE FOIS par fichier
 * à l'indexation (pas à chaque requête du modèle consommateur) — le coût reste
 * négligeable même incrémental, et nul si on ne configure rien (no-op par défaut).
 *
 * Compatible avec toute API "chat completions" façon OpenAI :
 * - Groq (free tier généreux, très rapide) : url = "https://api.groq.com/openai/v1/chat/completions", model = "llama-3.3-70b-versatile"
 * - Ollama en local (100% gratuit, privé)   : url = "http://localhost:11434/v1/chat/completions", model = "qwen2.5-coder:7b"
 * - OpenRouter (modèles gratuits dispo)     : url = "https://openrouter.ai/api/v1/chat/completions"
 *
 * Config attendue : { url, model, apiKey? } — apiKey omis pour Ollama local.
 */
export async function enrichSummary(fileSummary, fileContent, llmConfig) {
  if (!llmConfig || !llmConfig.url) return fileSummary; // pas configuré = comportement gratuit inchangé

  const prompt = [
    "Décris en une phrase (20 mots max) ce que fait ce fichier de code, orienté métier, pas syntaxe.",
    `Fichier: ${fileSummary.path}`,
    fileSummary.exports.length ? `Éléments détectés: ${fileSummary.exports.join(", ")}` : "",
    "Contenu (tronqué):",
    fileContent.slice(0, 3000),
  ].filter(Boolean).join("\n");

  try {
    const res = await fetch(llmConfig.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(llmConfig.apiKey ? { Authorization: `Bearer ${llmConfig.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: llmConfig.model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 60,
        temperature: 0.2,
      }),
    });
    if (!res.ok) return fileSummary; // échec silencieux -> on garde le résumé heuristique
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return text ? { ...fileSummary, intro: text } : fileSummary;
  } catch {
    return fileSummary; // pas de réseau / endpoint down -> ne bloque jamais le pipeline
  }
}
