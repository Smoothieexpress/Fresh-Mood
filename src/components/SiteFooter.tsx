import Link from "next/link";
import Image from "next/image";
import type { Settings } from "@/lib/settings";

export function SiteFooter({ settings }: { settings: Settings }) {
  const socials = [
    { href: settings.instagramUrl, label: "Instagram" },
    { href: settings.tiktokUrl, label: "TikTok" },
    { href: settings.facebookUrl, label: "Facebook" },
    { href: settings.whatsappNumber ? `https://wa.me/${settings.whatsappNumber}` : "", label: "WhatsApp" },
  ].filter((s) => s.href);
  return (
    <footer className="mt-auto bg-ink text-mint-50">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="flex flex-col gap-3 md:col-span-1">
          <Image src="/images/logo-fresh-mood.png" alt="Fresh Mood — Du fruit, du fun, du peps" width={112} height={100} className="h-28 w-28 rounded-full bg-white object-contain p-2" />
          <p className="text-sm text-mint-100/80">Healthy Food · Everyday Meals · Natural Drinks. Cotonou et Abomey-Calavi.</p>
        </div>
        <FooterCol title="Commander" links={[["/menu", "Notre menu"], ["/programmes", "Programmes"], ["/abonnements", "Abonnements"], ["/comment-commander", "Comment commander ?"], ["/livraison", "Livraison"]]} />
        <FooterCol title="Fresh Mood" links={[["/notre-histoire", "Notre histoire"], ["/notre-concept", "Notre concept"], ["/faq", "FAQ"], ["/contact", "Contact"]]} />
        <div className="flex flex-col gap-3">
          <FooterCol title="Légal" links={[["/conditions-generales", "Conditions générales"], ["/confidentialite", "Confidentialité"]]} />
          {socials.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-mint-100/30 px-3 py-1.5 text-sm hover:bg-white/10">
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-mint-100/70">© {new Date().getFullYear()} Fresh Mood · Bénin</div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-mint-300">{title}</h2>
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="text-sm text-mint-50/90 hover:text-white">
          {label}
        </Link>
      ))}
    </div>
  );
}
