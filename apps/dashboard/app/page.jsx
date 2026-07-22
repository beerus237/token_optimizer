"use client";
import { useState } from "react";
import { useAnalysis } from "../lib/store";
import TokenMeter from "../components/TokenMeter";
import { GitBranch, Loader2, ChevronDown } from "lucide-react";

export default function Home() {
  const { current, setCurrent } = useAnalysis();
  const [gitUrl, setGitUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [openModule, setOpenModule] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gitUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur inconnue");
      setCurrent(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-5 py-8 md:py-12">
      <header className="mb-8">
        <p className="font-mono text-xs text-amber-600 tracking-wide uppercase mb-2">Analyse de repo</p>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-ink leading-snug">
          Combien de tokens ton repo consomme-t-il vraiment ?
        </h1>
        <p className="text-muted mt-2 text-sm leading-relaxed">
          Colle l'URL d'un repo public GitHub ou GitLab. On le clone, on génère son contexte
          compact, et on te montre l'économie exacte.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 mb-8">
        <input
          value={gitUrl}
          onChange={(e) => setGitUrl(e.target.value)}
          placeholder="https://github.com/utilisateur/repo"
          className="flex-1 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-mono placeholder:text-muted/60 focus:border-navy focus:outline-none"
          required
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-navy text-white px-5 py-2.5 text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <GitBranch size={16} />}
          {loading ? "Analyse..." : "Analyser"}
        </button>
      </form>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {current && (
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-baseline justify-between mb-4 gap-3">
            <h2 className="font-semibold text-ink truncate">{current.repoName}</h2>
            <span className="text-xs text-muted font-mono shrink-0">
              {current.fileCount} fichiers · {current.moduleCount} modules
            </span>
          </div>

          <TokenMeter raw={current.tokens.raw} compact={current.tokens.compact} savedPercent={current.tokens.savedPercent} />

          <div className="mt-6 divide-y divide-line">
            {current.modules?.map((m) => (
              <div key={m.modulePath}>
                <button
                  onClick={() => setOpenModule(openModule === m.modulePath ? null : m.modulePath)}
                  className="w-full flex items-center justify-between py-3 text-left"
                >
                  <span className="text-sm font-mono text-ink">{m.modulePath}</span>
                  <ChevronDown
                    size={16}
                    className={`text-muted transition-transform shrink-0 ${openModule === m.modulePath ? "rotate-180" : ""}`}
                  />
                </button>
                {openModule === m.modulePath && (
                  <pre className="text-xs font-mono text-muted bg-paper rounded-lg p-3 mb-3 overflow-x-auto whitespace-pre-wrap">
                    {m.content}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
