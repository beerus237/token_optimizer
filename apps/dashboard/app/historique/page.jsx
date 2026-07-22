"use client";
import { useAnalysis } from "../../lib/store";

export default function HistoriquePage() {
  const { history } = useAnalysis();

  return (
    <div className="max-w-2xl mx-auto px-5 py-8 md:py-12">
      <header className="mb-6">
        <p className="font-mono text-xs text-amber-600 uppercase tracking-wide mb-2">Local à ce navigateur</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Historique des analyses</h1>
        <p className="text-muted text-sm mt-2">
          Stocké dans ce navigateur uniquement — pas encore synchronisé entre appareils
          (nécessiterait une base de données côté serveur).
        </p>
      </header>

      {history.length === 0 ? (
        <p className="text-sm text-muted">Aucune analyse pour l'instant.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {history.map((h, i) => (
            <li key={i} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-mono text-ink truncate">{h.repoName}</p>
                <p className="text-xs text-muted">{new Date(h.timestamp).toLocaleString("fr-FR")}</p>
              </div>
              <span className="font-mono text-sm font-semibold text-navy shrink-0">-{h.savedPercent}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
