import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/actions/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABELS, can, isStaff, type Permission } from "@/lib/permissions";

export const metadata: Metadata = { title: { default: "Administration", template: "%s · Admin Fresh Mood" }, robots: { index: false, follow: false } };

const ITEMS: { href: string; label: string; perm: Permission }[] = [
  { href: "/admin", label: "Tableau de bord", perm: "dashboard.view" },
  { href: "/admin/commandes", label: "Commandes", perm: "orders.view" },
  { href: "/admin/cuisine", label: "Cuisine", perm: "kitchen.view" },
  { href: "/admin/produits", label: "Catalogue", perm: "catalog.manage" },
  { href: "/admin/gammes", label: "Gammes", perm: "catalog.manage" },
  { href: "/admin/clients", label: "Clients", perm: "customers.view" },
  { href: "/admin/zones", label: "Zones de livraison", perm: "zones.manage" },
  { href: "/admin/promotions", label: "Promotions", perm: "promos.manage" },
  { href: "/admin/utilisateurs", label: "Utilisateurs", perm: "users.manage" },
  { href: "/admin/reglages", label: "Réglages", perm: "settings.manage" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/admin");
  if (!isStaff(user.role)) redirect("/compte");
  const items = ITEMS.filter((i) => can(user.role, i.perm));
  return (
    <div className="flex min-h-screen flex-wrap bg-[#F1F5F3]">
      <aside className="w-full bg-ink text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto print:hidden">
        <div className="flex items-center justify-between gap-2 p-5">
          <Link href="/admin" className="font-display text-2xl font-extrabold text-mint-300">
            fresh<span className="text-white">mood</span> <span className="font-sans text-xs font-medium text-mint-100">admin</span>
          </Link>
          <Link href="/" className="text-xs text-mint-100 underline lg:hidden">Voir le site</Link>
        </div>
        <AdminNav items={items.map(({ href, label }) => ({ href, label }))} />
        <div className="hidden border-t border-white/10 p-5 text-sm lg:block">
          <p className="font-semibold">{user.name}</p>
          <p className="text-mint-100/80">{ROLE_LABELS[user.role]}</p>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
            <Link href="/" className="text-mint-200 underline">Voir le site</Link>
            <Link href="/compte#mot-de-passe" className="text-mint-200 underline">Mot de passe</Link>
            <form action={logoutAction}><button className="text-mint-200 underline">Déconnexion</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1 p-4 md:p-8">{children}</div>
    </div>
  );
}
