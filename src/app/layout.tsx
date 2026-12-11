import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["600", "700", "800"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Fresh Mood — Repas, smoothies et livraison à Cotonou et Abomey-Calavi",
    template: "%s · Fresh Mood",
  },
  description:
    "Fresh Mood : repas africains et internationaux, repas sportifs, menus équilibrés et smoothies naturels. Commande en ligne et livraison à Cotonou et Abomey-Calavi.",
  openGraph: { type: "website", locale: "fr_BJ", siteName: "Fresh Mood" },
};

export const viewport: Viewport = { themeColor: "#0F7A57" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
