import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

// La réinitialisation automatique nécessite un service SMS ou email (à configurer).
// En attendant, l'équipe vérifie l'identité et réinitialise depuis l'administration.
export default function ForgotPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl font-extrabold">Mot de passe oublié</h1>
      <p className="mt-4 text-muted">
        Contacte-nous sur WhatsApp ou par téléphone depuis le numéro de ton compte. Après vérification, l&apos;équipe te donne un mot de passe provisoire à changer.
      </p>
      <p className="mt-4 rounded-2xl bg-sun-100 p-4 text-sm">La réinitialisation automatique par SMS ou email sera activée dès que le service d&apos;envoi sera configuré.</p>
    </div>
  );
}
