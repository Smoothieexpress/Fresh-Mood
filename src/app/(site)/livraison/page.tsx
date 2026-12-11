import type { Metadata } from "next";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Livraison à Cotonou et Abomey-Calavi",
  description: "Zones, frais et minimums de livraison Fresh Mood à Cotonou et Abomey-Calavi. Livraison à domicile et au bureau.",
};
export const dynamic = "force-dynamic";

export default async function DeliveryPage() {
  const [zones, settings] = await Promise.all([
    db.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ city: "asc" }, { position: "asc" }] }),
    getSettings(),
  ]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-extrabold md:text-5xl">Livraison</h1>
      <p className="mt-3 text-xl text-muted">À domicile ou au bureau. Les frais sont affichés avant de valider ta commande.</p>
      {zones.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-sun-100 p-4 font-semibold">Les zones de livraison seront publiées à l&apos;ouverture.</p>
      ) : (
        <div className="mt-8 overflow-hidden rounded-3xl border border-mint-100">
          <table className="w-full text-left">
            <thead className="bg-mint-50 text-sm"><tr><th className="p-4">Zone</th><th className="p-4">Ville</th><th className="p-4 text-right">Frais</th><th className="p-4 text-right">Minimum</th></tr></thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id} className="border-t border-mint-100">
                  <td className="p-4 font-semibold">{z.name}</td>
                  <td className="p-4">{z.city}</td>
                  <td className="p-4 text-right">{fcfa(z.fee)}</td>
                  <td className="p-4 text-right">{z.minOrder ? fcfa(z.minOrder) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl bg-mint-50 p-5"><h2 className="font-bold">Point de repère</h2><p className="mt-1 text-sm text-muted">Ajoute un repère (pharmacie, école, portail…) : le livreur te trouve plus vite.</p></div>
        <div className="rounded-3xl bg-mint-50 p-5"><h2 className="font-bold">Retrait</h2><p className="mt-1 text-sm text-muted">{settings.pickupEnabled === "true" ? `Retrait possible${settings.pickupAddress ? ` : ${settings.pickupAddress}` : ""}.` : "Le retrait sur place sera proposé plus tard."}</p></div>
      </div>
    </div>
  );
}
