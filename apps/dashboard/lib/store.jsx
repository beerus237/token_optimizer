"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";

const AnalysisContext = createContext(null);
const HISTORY_KEY = "token-manager:history";
const CURRENT_KEY = "token-manager:current";

export function AnalysisProvider({ children }) {
  const [current, setCurrentState] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    try {
      const c = sessionStorage.getItem(CURRENT_KEY);
      if (c) setCurrentState(JSON.parse(c));
      const h = localStorage.getItem(HISTORY_KEY);
      if (h) setHistory(JSON.parse(h));
    } catch {
      /* stockage indisponible (navigation privée...) — on continue sans persistance */
    }
  }, []);

  const setCurrent = useCallback((result) => {
    setCurrentState(result);
    try { sessionStorage.setItem(CURRENT_KEY, JSON.stringify(result)); } catch { /* ignore */ }
    if (result) {
      setHistory((prev) => {
        const entry = {
          repoName: result.repoName,
          timestamp: new Date().toISOString(),
          tokensRaw: result.tokens.raw,
          tokensCompact: result.tokens.compact,
          savedPercent: result.tokens.savedPercent,
        };
        const next = [entry, ...prev].slice(0, 20);
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
    }
  }, []);

  return (
    <AnalysisContext.Provider value={{ current, setCurrent, history }}>
      {children}
    </AnalysisContext.Provider>
  );
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext);
  if (!ctx) throw new Error("useAnalysis doit être utilisé sous AnalysisProvider");
  return ctx;
}
