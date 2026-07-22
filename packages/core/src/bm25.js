const K1 = 1.5;
const B = 0.75;

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9_]+/g) || []).filter((t) => t.length > 1);
}

/**
 * Index BM25 minimal en mémoire. docs: [{ id, text, ...meta }]
 * Pas d'embeddings, pas de dépendance réseau — juste un scoring par fréquence de termes.
 */
export function buildBM25Index(docs) {
  const tokenizedDocs = docs.map((d) => ({ ...d, tokens: tokenize(d.text) }));
  const N = tokenizedDocs.length;
  const avgdl = N ? tokenizedDocs.reduce((sum, d) => sum + d.tokens.length, 0) / N : 0;

  const df = new Map(); // document frequency par terme
  for (const d of tokenizedDocs) {
    const seen = new Set(d.tokens);
    for (const term of seen) df.set(term, (df.get(term) || 0) + 1);
  }
  const idf = (term) => {
    const n = df.get(term) || 0;
    return Math.log((N - n + 0.5) / (n + 0.5) + 1);
  };

  function search(query, topK = 5) {
    const queryTerms = [...new Set(tokenize(query))];
    const scored = tokenizedDocs.map((d) => {
      const tf = new Map();
      for (const t of d.tokens) tf.set(t, (tf.get(t) || 0) + 1);
      let score = 0;
      for (const term of queryTerms) {
        const f = tf.get(term) || 0;
        if (f === 0) continue;
        const denom = f + K1 * (1 - B + (B * d.tokens.length) / (avgdl || 1));
        score += idf(term) * ((f * (K1 + 1)) / denom);
      }
      return { ...d, score };
    });
    return scored
      .filter((d) => d.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  return { search };
}
