import type { Metadata } from "next";
import { LoginForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/connexion">) {
  const sp = await searchParams;
  const next = typeof sp.suite === "string" ? sp.suite : undefined;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl font-extrabold">Connexion</h1>
      <p className="mb-6 mt-2 text-muted">Retrouve tes commandes et tes adresses.</p>
      <LoginForm next={next} />
    </div>
  );
}
