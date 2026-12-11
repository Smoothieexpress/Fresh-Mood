import type { Metadata } from "next";
import { RegisterForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Créer un compte", robots: { index: false } };

export default async function RegisterPage({ searchParams }: PageProps<"/inscription">) {
  const sp = await searchParams;
  const next = typeof sp.suite === "string" ? sp.suite : undefined;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl font-extrabold">Créer un compte</h1>
      <p className="mb-6 mt-2 text-muted">Commander sans compte reste possible. Le compte te permet de suivre l&apos;historique.</p>
      <RegisterForm next={next} />
    </div>
  );
}
