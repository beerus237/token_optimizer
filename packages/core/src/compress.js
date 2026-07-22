import { countTokens } from "./tokens.js";

const STOPWORDS = new Set([
  // FR + EN minimal, suffisant pour ne pas fausser la similarité entre phrases
  "le", "la", "les", "un", "une", "des", "de", "du", "et", "ou", "à", "au", "aux",
  "ce", "cette", "ces", "que", "qui", "pour", "dans", "sur", "par", "avec", "est",
  "sont", "être", "avoir", "il", "elle", "ils", "elles", "nous", "vous", "je", "tu",
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are",
  "be", "this", "that", "it", "as", "at", "by", "from",
]);

function splitSentences(text) {
  // Découpage naïf mais robuste sur ponctuation forte, en gardant les phrases assez longues
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?;])\s+(?=[A-ZÀ-Ý])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
}

function tokenize(sentence) {
  return (sentence.toLowerCase().match(/[a-zà-ÿ0-9]+/g) || []).filter((w) => !STOPWORDS.has(w) && w.length > 1);
}

function jaccardSimilarity(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const w of a) if (b.has(w)) intersection++;
  return intersection / (Math.log(a.size + 1) + Math.log(b.size + 1) || 1);
}

/**
 * TextRank (Mihalcea & Tarau, 2004) : classe les phrases par centralité dans un graphe
 * de similarité, sans modèle ni appel réseau. Alternative gratuite et locale à
 * LLMLingua-2 quand on veut juste réduire un texte long à ses phrases les plus
 * représentatives (documentation, contenu extrait de PDF, etc.)
 */
export function compressText(text, targetRatio = 0.3) {
  const sentences = splitSentences(text);
  if (sentences.length <= 3) {
    return { compressed: text, originalTokens: countTokens(text), compressedTokens: countTokens(text), ratio: 1 };
  }

  const wordSets = sentences.map((s) => new Set(tokenize(s)));
  const n = sentences.length;
  const scores = new Array(n).fill(1 / n);
  const sim = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const s = jaccardSimilarity(wordSets[i], wordSets[j]);
      sim[i][j] = s;
      sim[j][i] = s;
    }
  }
  const rowSums = sim.map((row) => row.reduce((a, b) => a + b, 0));

  const DAMPING = 0.85;
  for (let iter = 0; iter < 20; iter++) {
    const next = new Array(n).fill((1 - DAMPING) / n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j || rowSums[j] === 0) continue;
        next[i] += DAMPING * (sim[i][j] / rowSums[j]) * scores[j];
      }
    }
    for (let i = 0; i < n; i++) scores[i] = next[i];
  }

  const targetCount = Math.max(1, Math.round(n * targetRatio));
  const ranked = scores
    .map((score, idx) => ({ idx, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx); // remettre dans l'ordre d'origine pour la lisibilité

  const compressed = ranked.map((r) => sentences[r.idx]).join(" ");
  const originalTokens = countTokens(text);
  const compressedTokens = countTokens(compressed);

  return {
    compressed,
    originalTokens,
    compressedTokens,
    ratio: originalTokens > 0 ? Math.round((compressedTokens / originalTokens) * 100) / 100 : 1,
  };
}
