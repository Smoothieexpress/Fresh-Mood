/** Illustrations vectorielles de secours quand un produit n'a pas encore de photo. */
export type IllustrationKind = "plate" | "bowl" | "salad" | "glass";

export function Illustration({ kind, className }: { kind: IllustrationKind; className?: string }) {
  const common = { viewBox: "0 0 200 200", className, "aria-hidden": true as const };
  switch (kind) {
    case "glass":
      return (
        <svg {...common}>
          <circle cx="132" cy="54" r="22" fill="#3FCF97" />
          <path d="M126 36c8-12 22-12 22-12s-2 14-14 18z" fill="#0F7A57" />
          <path d="M62 60h76l-10 112a10 10 0 0 1-10 9H82a10 10 0 0 1-10-9z" fill="#fff" opacity=".85" />
          <path d="M66 92h68l-7 80a8 8 0 0 1-8 7H81a8 8 0 0 1-8-7z" fill="#FF9F3A" />
          <path d="M66 92c12 8 22-6 34 0s22 8 34 0" stroke="#FFCE3A" strokeWidth="8" fill="none" />
          <rect x="108" y="18" width="8" height="90" rx="4" transform="rotate(14 112 60)" fill="#6A3FA3" />
          <circle cx="88" cy="130" r="5" fill="#fff" opacity=".6" />
          <circle cx="110" cy="150" r="4" fill="#fff" opacity=".6" />
        </svg>
      );
    case "bowl":
      return (
        <svg {...common}>
          <ellipse cx="100" cy="112" rx="78" ry="22" fill="#0A4533" />
          <path d="M22 112c0 40 34 64 78 64s78-24 78-64z" fill="#fff" />
          <path d="M22 112c0 40 34 64 78 64s78-24 78-64z" fill="#3FCF97" opacity=".25" />
          <circle cx="70" cy="100" r="22" fill="#F4F1E8" />
          <circle cx="62" cy="96" r="3" fill="#E9E3D1" />
          <circle cx="76" cy="104" r="3" fill="#E9E3D1" />
          <path d="M98 86h40a12 12 0 0 1 0 24H98z" fill="#C8792F" />
          <path d="M104 92l8 12M116 92l8 12M128 92l8 12" stroke="#8F4F1A" strokeWidth="3" />
          <circle cx="146" cy="104" r="12" fill="#7FE0B8" />
          <circle cx="124" cy="120" r="9" fill="#FF7A59" />
          <circle cx="92" cy="122" r="10" fill="#FFCE3A" />
          <path d="M44 108c8-10 18-10 22-4" stroke="#1FB07C" strokeWidth="6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "salad":
      return (
        <svg {...common}>
          <circle cx="100" cy="110" r="76" fill="#fff" />
          <circle cx="100" cy="110" r="62" fill="#B4ECD3" />
          <path d="M60 96c10-24 40-30 52-12-18-2-34 8-38 24z" fill="#1FB07C" />
          <path d="M140 92c-6-22-34-30-48-14 16 0 30 10 32 26z" fill="#3FCF97" />
          <circle cx="82" cy="126" r="11" fill="#FF5C5C" />
          <circle cx="120" cy="130" r="11" fill="#FF5C5C" />
          <ellipse cx="102" cy="108" rx="14" ry="10" fill="#FFCE3A" />
          <circle cx="102" cy="108" r="5" fill="#FF9F3A" />
          <path d="M70 140c20 10 40 10 60 0" stroke="#6A3FA3" strokeWidth="6" strokeLinecap="round" fill="none" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="100" cy="112" r="76" fill="#fff" />
          <circle cx="100" cy="112" r="60" fill="#FFF6DA" />
          <ellipse cx="80" cy="116" rx="30" ry="24" fill="#FFFDF5" />
          <circle cx="74" cy="112" r="3" fill="#EFE6C8" />
          <circle cx="88" cy="122" r="3" fill="#EFE6C8" />
          <path d="M112 86c22-6 38 12 30 32-6 14-30 16-38 2-6-12-2-30 8-34z" fill="#C8792F" />
          <path d="M120 96c10 0 16 8 14 16" stroke="#8F4F1A" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M70 146c10 6 24 6 34 0" stroke="#FF5C5C" strokeWidth="8" strokeLinecap="round" fill="none" />
          <circle cx="126" cy="146" r="8" fill="#1FB07C" />
          <circle cx="140" cy="138" r="6" fill="#3FCF97" />
        </svg>
      );
  }
}

export const THEMES = {
  mint: { bg: "bg-mint-100", text: "text-ink", sub: "text-muted", art: "plate" as IllustrationKind, chip: "bg-mint-700 text-white", label: "text-mint-800" },
  dark: { bg: "bg-ink", text: "text-white", sub: "text-mint-100", art: "bowl" as IllustrationKind, chip: "bg-sun-300 text-ink", label: "text-mint-700" },
  grape: { bg: "bg-grape-100", text: "text-ink", sub: "text-muted", art: "salad" as IllustrationKind, chip: "bg-grape-500 text-white", label: "text-grape-700" },
  sun: { bg: "bg-sun-300", text: "text-ink", sub: "text-ink", art: "glass" as IllustrationKind, chip: "bg-ink text-sun-300", label: "text-sun-800" },
} as const;

export type ThemeKey = keyof typeof THEMES;

export function theme(key: string | null | undefined) {
  return THEMES[(key as ThemeKey) in THEMES ? (key as ThemeKey) : "mint"];
}
