"use client";

import { useState } from "react";

/** Sur téléphone, cache les filtres secondaires derrière un bouton ; toujours visibles sur grand écran. */
export function FilterToggle({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="contents">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="filtres-secondaires"
        className="flex h-11 w-fit items-center gap-2 rounded-xl border border-mint-200 px-4 font-semibold sm:hidden"
      >
        {label} <span className={`transition ${open ? "rotate-180" : ""}`} aria-hidden="true">▾</span>
      </button>
      <div id="filtres-secondaires" className={`${open ? "grid" : "hidden"} grid-cols-2 gap-2 sm:flex`}>
        {children}
      </div>
    </div>
  );
}
