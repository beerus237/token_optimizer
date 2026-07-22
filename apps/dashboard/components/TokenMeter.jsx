"use client";

/**
 * Élément signature du produit : une jauge qui matérialise la compression
 * (tokens bruts -> tokens compacts), pas une métrique isolée avec dégradé.
 * La portion ambre = ce qui reste (compact) ; la portion neutre = ce qui a été économisé.
 */
export default function TokenMeter({ raw, compact, savedPercent }) {
  const keptPercent = Math.max(2, 100 - savedPercent); // largeur mini visible même si très petite

  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="font-mono text-xs text-muted tracking-tight">
          {raw.toLocaleString("fr-FR")} → {compact.toLocaleString("fr-FR")} tokens
        </span>
        <span className="font-mono text-sm font-semibold text-navy">
          -{savedPercent}%
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-line overflow-hidden" role="img" aria-label={`${savedPercent} pourcent de tokens économisés`}>
        <div
          className="h-full bg-amber rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${keptPercent}%` }}
        />
      </div>
    </div>
  );
}
