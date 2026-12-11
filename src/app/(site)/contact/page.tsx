import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Contact", description: "Contacter Fresh Mood : WhatsApp, téléphone, commandes entreprises et partenariats." };
export const dynamic = "force-dynamic";

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const settings = await getSettings();
  const sujet = (await searchParams).sujet === "entreprise";
  const wa = settings.whatsappNumber;
  const msg = sujet ? "Bonjour Fresh Mood, je souhaite des informations pour des commandes d'entreprise." : "Bonjour Fresh Mood !";
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-extrabold md:text-5xl">Contact</h1>
      <p className="mt-3 text-xl text-muted">Une question, une commande groupée, un partenariat ? On te répond vite.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-3xl bg-[#25D366]/15 p-6">
          <h2 className="text-xl font-bold">WhatsApp</h2>
          {wa ? (
            <>
              <p className="text-muted">{displayPhone(`+${wa}`)}</p>
              <a href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="w-fit rounded-xl bg-[#25D366] px-5 py-3 font-bold text-[#0B2B17]">Écrire sur WhatsApp</a>
            </>
          ) : (
            <p className="text-muted">Numéro bientôt disponible.</p>
          )}
        </div>
        <div className="flex flex-col gap-2 rounded-3xl bg-grape-100 p-6">
          <h2 className="text-xl font-bold">Entreprises &amp; salles de sport</h2>
          <p className="text-muted">Déjeuners d&apos;équipe, commandes groupées, offres pour vos adhérents : présentez-nous votre besoin sur WhatsApp.</p>
        </div>
      </div>
    </div>
  );
}
