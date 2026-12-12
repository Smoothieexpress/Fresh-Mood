import type { Metadata } from "next";
import { ResetPasswordFlow } from "@/components/ResetPasswordFlow";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

export default function ForgotPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl font-extrabold">Mot de passe oublié</h1>
      <p className="mb-6 mt-3 text-muted">Reçois un code à 6 chiffres par SMS sur le numéro de ton compte, puis choisis un nouveau mot de passe.</p>
      <ResetPasswordFlow />
    </div>
  );
}
