"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GitBranch, Search, FileInput, History } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Analyser", icon: GitBranch },
  { href: "/rechercher", label: "Rechercher", icon: Search },
  { href: "/convertir", label: "Convertir", icon: FileInput },
  { href: "/historique", label: "Historique", icon: History },
];

export default function NavShell({ children }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Rail latéral — desktop uniquement */}
      <nav className="hidden md:flex md:flex-col md:w-60 md:shrink-0 border-r border-line bg-surface px-4 py-6">
        <div className="flex items-center gap-2 px-2 mb-8">
          <span className="h-8 w-8 rounded-lg bg-navy flex items-center justify-center">
            <span className="font-mono text-amber text-sm font-bold">»«</span>
          </span>
          <span className="font-semibold text-ink tracking-tight">Token Manager</span>
        </div>
        <ul className="flex flex-col gap-1">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                    active ? "bg-navy text-white" : "text-muted hover:bg-paper hover:text-ink"
                  }`}
                >
                  <Icon size={17} strokeWidth={2} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Contenu principal */}
      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      {/* Barre d'onglets — mobile uniquement, fixe en bas (feel app native) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-line flex items-stretch z-20 pb-[env(safe-area-inset-bottom)]">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className="flex-1 flex flex-col items-center justify-center gap-1 py-2.5"
            >
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} className={active ? "text-navy" : "text-muted"} />
              <span className={`text-[11px] ${active ? "text-navy font-medium" : "text-muted"}`}>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
