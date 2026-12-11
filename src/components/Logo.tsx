import Link from "next/link";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" aria-label="Fresh Mood, accueil" className="flex items-center gap-2">
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="22" r="16" fill="#FFCE3A" />
        <path d="M20 8c6-6 14-4 14-4s0 9-8 12c-4 1.5-6 0-6 0z" fill="#3FCF97" />
        <path d="M13 23c1.8 3.4 4.2 5 7 5s5.2-1.6 7-5" stroke="#14281F" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <circle cx="15" cy="18" r="1.8" fill="#14281F" />
        <circle cx="25" cy="18" r="1.8" fill="#14281F" />
      </svg>
      <span className={`font-display text-[22px] font-extrabold leading-none tracking-tight ${light ? "text-white" : "text-ink"}`}>
        fresh<span className={light ? "text-mint-300" : "text-mint-700"}>mood</span>
      </span>
    </Link>
  );
}
