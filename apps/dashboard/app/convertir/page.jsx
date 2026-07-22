"use client";
import { useState } from "react";
import { UploadCloud, Loader2, Copy, Check } from "lucide-react";

export default function ConvertirPage() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showCompressed, setShowCompressed] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/convert", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur inconnue");
      setResult(data);
      setShowCompressed(Boolean(data.compressed));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    const text = showCompressed && result.compressed ? result.compressed : result.markdown;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="max-w-2xl mx-auto px-5 py-8 md:py-12">
      <header className="mb-6">
        <p className="font-mono text-xs text-amber-600 uppercase tracking-wide mb-2">Documents → markdown</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">PDF, DOCX, JSON — ne garder que l'essentiel</h1>
        <p className="text-muted text-sm mt-2">15 Mo max. La structure du document est conservée, le superflu est retiré.</p>
      </header>

      <form onSubmit={handleSubmit} className="mb-6">
        <label className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line bg-surface px-6 py-10 cursor-pointer hover:border-navy transition-colors">
          <UploadCloud size={22} className="text-muted" />
          <span className="text-sm text-muted text-center px-4">
            {file ? file.name : "Choisir un fichier .pdf, .docx ou .json"}
          </span>
          <input type="file" accept=".pdf,.docx,.json" className="hidden" onChange={(e) => setFile(e.target.files[0])} />
        </label>
        <button
          type="submit"
          disabled={!file || loading}
          className="mt-4 w-full rounded-lg bg-navy text-white px-5 py-2.5 text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : null}
          {loading ? "Conversion..." : "Convertir"}
        </button>
      </form>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {result && (
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-center justify-between mb-3 gap-2">
            <span className="text-sm font-mono text-ink truncate">{result.filename}</span>
            <button onClick={handleCopy} className="flex items-center gap-1.5 text-xs text-muted hover:text-ink shrink-0">
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copié" : "Copier"}
            </button>
          </div>

          {result.compressed && (
            <div className="flex gap-2 mb-3">
              <button
                onClick={() => setShowCompressed(false)}
                className={`text-xs px-3 py-1 rounded-full border ${!showCompressed ? "bg-navy text-white border-navy" : "border-line text-muted"}`}
              >
                Complet ({result.tokens.original})
              </button>
              <button
                onClick={() => setShowCompressed(true)}
                className={`text-xs px-3 py-1 rounded-full border ${showCompressed ? "bg-navy text-white border-navy" : "border-line text-muted"}`}
              >
                Compressé ({result.tokens.compressed})
              </button>
            </div>
          )}

          <pre className="text-xs font-mono text-muted bg-paper rounded-lg p-4 overflow-x-auto whitespace-pre-wrap max-h-96">
            {showCompressed && result.compressed ? result.compressed : result.markdown}
          </pre>
        </section>
      )}
    </div>
  );
}
