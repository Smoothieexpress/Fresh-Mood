import { CartProvider } from "@/components/cart/CartProvider";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { AssistantWidget } from "@/components/AssistantWidget";
import { assistantConfigured } from "@/lib/assistant/config";
import { FavoritesProvider } from "@/components/Favorites";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, user] = await Promise.all([getSettings(), getCurrentUser()]);
  const favorites = user ? await db.favorite.findMany({ where: { userId: user.id }, select: { productId: true } }) : [];
  return (
    <CartProvider>
    <FavoritesProvider initial={favorites.map((f) => f.productId)}>
      <SiteHeader />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
      <WhatsAppButton number={settings.whatsappNumber} />
      {assistantConfigured() && settings.assistantEnabled === "true" && <AssistantWidget />}
    </FavoritesProvider>
    </CartProvider>
  );
}
