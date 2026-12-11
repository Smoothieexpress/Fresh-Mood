import Image from "next/image";
import { FruitGlass, fruitColors } from "./FruitGlass";
import { Illustration, theme } from "./Illustration";

/** Photo du produit, ou illustration de la gamme tant qu'aucune photo n'est ajoutée. */
export function ProductVisual({
  imageUrl,
  name,
  categoryTheme,
  className = "",
  sizes = "(max-width: 768px) 100vw, 33vw",
  priority = false,
  ingredients,
}: {
  imageUrl: string | null;
  name: string;
  categoryTheme: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Pour les boissons sans photo : le verre prend les couleurs des fruits. */
  ingredients?: string | null;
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
  const colors = categoryTheme === "sun" ? fruitColors(ingredients) : [];
  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${soft} ${className}`}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/40" aria-hidden="true" />
      {colors.length > 0 ? (
        <FruitGlass colors={colors} className="h-[74%] w-[74%] drop-shadow-sm" />
      ) : (
        <Illustration kind={t.art} className="h-[78%] w-[78%] drop-shadow-sm" />
      )}
    </div>
  );
}
