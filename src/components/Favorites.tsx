"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition } from "react";
import { toggleFavoriteAction } from "@/actions/account";

const Ctx = createContext<{ ids: Set<string>; toggle: (id: string) => void }>({ ids: new Set(), toggle: () => {} });

export function FavoritesProvider({ initial, children }: { initial: string[]; children: React.ReactNode }) {
  const [ids, setIds] = useState(() => new Set(initial));
  const router = useRouter();
  const [, start] = useTransition();
  const toggle = (id: string) => {
    const was = ids.has(id);
    setIds((s) => { const n = new Set(s); if (was) n.delete(id); else n.add(id); return n; });
    start(async () => {
      const r = await toggleFavoriteAction(id);
      if (!r.ok) {
        setIds((s) => { const n = new Set(s); n.delete(id); return n; });
        router.push(`/connexion?suite=${encodeURIComponent(location.pathname)}`);
      } else if (r.favorite === was) {
        setIds((s) => { const n = new Set(s); if (r.favorite) n.add(id); else n.delete(id); return n; });
      }
    });
  };
  return <Ctx.Provider value={{ ids, toggle }}>{children}</Ctx.Provider>;
}

export function FavoriteButton({ productId, name, className = "" }: { productId: string; name: string; className?: string }) {
  const { ids, toggle } = useContext(Ctx);
  const on = ids.has(productId);
  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(productId); }}
      aria-pressed={on}
      aria-label={on ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
      className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-md transition hover:scale-110 ${className}`}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.2 5 6.6 5c2 0 3.3 1.1 4.1 2.3h2.6C14.1 6.1 15.4 5 17.4 5c3.4 0 5.4 3.6 4.1 6.8C19.5 16.4 12 21 12 21z" fill={on ? "#e5484d" : "none"} stroke={on ? "#e5484d" : "#14281f"} strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
