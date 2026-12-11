export default function Forbidden() {
  return (
    <div className="rounded-2xl bg-white p-8">
      <h1 className="text-2xl font-extrabold">Accès non autorisé</h1>
      <p className="mt-2 text-muted">Ton rôle ne donne pas accès à cette page. Demande au super administrateur si besoin.</p>
    </div>
  );
}
