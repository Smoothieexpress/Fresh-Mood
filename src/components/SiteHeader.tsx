import Link from "next/link";
import { Logo } from "./Logo";
import { CartButton } from "./cart/CartButton";
import { MobileMenu } from "./MobileMenu";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/permissions";

export const NAV = [
  { href: "/menu", label: "Menu" },
  { href: "/gamme/fresh-fit", label: "Fresh Fit" },
  { href: "/gamme/fresh-balance", label: "Fresh Balance" },
  { href: "/gamme/fresh-drinks", label: "Fresh Drinks" },
  { href: "/programmes", label: "Programmes" },
  { href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  const account = user
    ? { href: isStaff(user.role) ? "/admin" : "/compte", label: isStaff(user.role) ? "Admin" : "Mon compte" }
    : { href: "/connexion", label: "Connexion" };
  return (
    <header className="sticky top-0 z-40 border-b border-mint-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-2">
          <MobileMenu nav={NAV} account={account} />
          <Logo />
        </div>
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-[15px] font-medium text-muted hover:bg-mint-50 hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href={account.href} className="hidden h-11 items-center rounded-xl px-3 text-[15px] font-semibold text-ink hover:bg-mint-50 sm:flex">
            {account.label}
          </Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
