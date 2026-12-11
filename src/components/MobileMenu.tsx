"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function MobileMenu({ nav, account }: { nav: { href: string; label: string }[]; account: { href: string; label: string } }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fermer le menu après navigation
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint-50"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
        </svg>
      </button>
      {open && (
        <div className="fixed inset-x-0 top-16 z-50 border-b border-mint-100 bg-white px-4 pb-6 pt-2 shadow-xl">
          <nav aria-label="Menu mobile" className="flex flex-col">
            {[{ href: "/", label: "Accueil" }, ...nav, account].map((n) => (
              <Link key={n.href} href={n.href} className="border-b border-mint-50 py-3.5 text-lg font-semibold">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
