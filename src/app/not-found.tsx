import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <p className="font-display text-7xl font-extrabold text-mint-700">404</p>
      <h1 className="text-2xl font-bold">Cette page n&apos;existe pas</h1>
      <Link href="/" className="rounded-2xl bg-mint-700 px-6 py-3 font-bold text-white">Retour à l&apos;accueil</Link>
    </div>
  );
}
