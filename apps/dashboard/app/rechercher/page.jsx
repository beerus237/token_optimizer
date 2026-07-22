"use client";
import { useState, useMemo } from "react";
import { useAnalysis } from "../../lib/store";
import { buildBM25Index } from "@token-manager/core/src/bm25.js";
import { Search } from "lucide-react";

function buildDocs(modules) {
  const docs = [];
  for (const m of modules) {
    const sections = m.content.split(/\n(?=## )/g);
    for (const section of sections) {
      if (!section.startsWith("## ")) continue;
      const fileLabel = section.split("\n")[0].replace(/^##\s*/, "").trim();
      docs.push({ id: `${m.modulePath}::${fileLabel}`, modulePath: m.modulePath, fileLabel, text: section });
    }
  }
  return docs;
}

export default function RecherchePage() {
  const { current } = useAnalysis();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  const index = useMemo(() => {
    if (!current?.modules) return null;
    return buildBM25Index(buildDocs(current.modules));
  }, [current]);

  function handleSearch(e) {
    e.preventDefault();
    if (!index) return;
    setResults(index.search(query, 8));
  }

  if (!current) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-16 text-center">
        <p className="text-muted text-sm">
          Analyse d'abord un repo dans l'onglet <span className="font-medium text-ink">Analyser</span> pour pouvoir
          chercher dedans.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-5 py-8 md:py-12">
      <header className="mb-6">
        <p className="font-mono text-xs text-amber-600 uppercase tracking-wide mb-2">Recherche BM25 · local, gratuit</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Trouver sans deviner le module</h1>
        <p className="text-muted text-sm mt-2">
          Sur <span className="font-mono">{current.repoName}</span> — {current.modules.length} modules indexés.
        </p>
      </header>

      <form onSubmit={handleSearch} className="flex gap-2 mb-6">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ex: middleware d'authentification"
          className="flex-1 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm focus:border-navy focus:outline-none"
        />
        <button className="rounded-lg bg-navy text-white px-4 py-2.5 flex items-center gap-2 text-sm font-medium shrink-0">
          <Search size={16} />
          Chercher
        </button>
      </form>

      <div className="space-y-3">
        {results.map((r) => (
          <div key={r.id} className="rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <span className="text-sm font-mono text-ink truncate">{r.fileLabel}</span>
              <span className="text-xs font-mono text-amber-600 shrink-0">score {r.score.toFixed(2)}</span>
            </div>
            <pre className="text-xs font-mono text-muted whitespace-pre-wrap">{r.text.trim()}</pre>
          </div>
        ))}
        {results.length === 0 && query && <p className="text-sm text-muted">Aucun résultat.</p>}
      </div>
    </div>
  );
}
