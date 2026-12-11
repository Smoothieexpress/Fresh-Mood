"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-xl bg-ink px-4 py-2 font-bold text-white print:hidden">
      Imprimer / PDF
    </button>
  );
}
