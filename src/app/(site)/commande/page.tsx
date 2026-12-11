import type { Metadata } from "next";
import { Checkout } from "@/components/cart/Checkout";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings, paymentMode } from "@/lib/settings";

export const metadata: Metadata = { title: "Validation de commande", robots: { index: false } };

export default async function CheckoutPage() {
  const [zones, settings, user] = await Promise.all([
    db.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
    getSettings(),
    getCurrentUser(),
  ]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-6 text-4xl font-extrabold">Validation de commande</h1>
      <Checkout
        zones={zones.map((z) => ({ id: z.id, name: z.name, city: z.city, fee: z.fee, minOrder: z.minOrder }))}
        cashOnDelivery={settings.cashOnDelivery === "true"}
        pickupEnabled={settings.pickupEnabled === "true"}
        pickupAddress={settings.pickupAddress}
        paymentMode={paymentMode()}
        defaults={{ name: user?.name ?? "", phone: user?.phone ?? "" }}
      />
    </div>
  );
}
