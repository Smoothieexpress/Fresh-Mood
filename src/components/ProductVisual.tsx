import Image from "next/image";
import { Illustration, theme } from "./Illustration";

/** Photo du produit, ou illustration de la gamme tant qu'aucune photo n'est ajoutée. */
export function ProductVisual({
  imageUrl,
  name,
  categoryTheme,
  className = "",
  sizes = "(max-width: 768px) 100vw, 33vw",
  priority = false,
}: {
  imageUrl: string | null;
  name: string;
  categoryTheme: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const t = theme(categoryTheme);
  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <Image src={imageUrl} alt={name} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const soft = categoryTheme === "dark" ? "bg-mint-100" : t.bg;
  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${soft} ${className}`}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/40" aria-hidden="true" />
      <Illustration kind={t.art} className="h-[78%] w-[78%] drop-shadow-sm" />
    </div>
  );
}
