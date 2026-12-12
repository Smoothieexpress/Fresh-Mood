import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { smsProvider } from "@/lib/sms";

export const metadata = { title: "Notifications" };

const STATUS: Record<string, [string, string]> = {
  SENT: ["Envoyé", "bg-mint-100 text-mint-900"],
  FAILED: ["Échec", "bg-red-100 text-red-900"],
  SKIPPED: ["Non envoyé", "bg-sun-100 text-sun-800"],
  QUEUED: ["En cours", "bg-gray-100 text-gray-800"],
};

export default async function NotificationsAdmin() {
  await requirePermission("notifications.view");
  const rows = await db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { order: { select: { id: true, code: true } } } });
  const provider = smsProvider();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Notifications SMS" sub="Les 200 derniers messages" />
      {provider === "none" && (
        <p className="rounded-2xl bg-sun-100 p-4 text-sm">
          <strong>Aucun fournisseur SMS n&apos;est branché :</strong> les messages sont préparés et enregistrés ici, mais pas envoyés. Les codes de mot de passe ne sont jamais affichés en clair dans cette liste.
        </p>
      )}
      <Panel>
        {rows.length === 0 ? <p className="text-sm text-muted">Aucune notification pour le moment.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3">Date</th><th className="pr-3">Destinataire</th><th className="pr-3">Message</th><th className="pr-3">Commande</th><th>Statut</th></tr></thead>
              <tbody>
                {rows.map((n) => {
                  const [label, tone] = STATUS[n.status];
                  // Le code de réinitialisation n'est jamais réaffiché.
                  const body = n.template === "password.reset" ? n.body.replace(/\d{6}/, "••••••") : n.body;
                  return (
                    <tr key={n.id} className="border-t border-mint-50 align-top">
                      <td className="whitespace-nowrap py-2.5 pr-3 text-muted">{formatDateTime(n.createdAt)}</td>
                      <td className="whitespace-nowrap pr-3">{n.to}</td>
                      <td className="pr-3">{body}{n.error && <span className="block text-xs text-red-800">{n.error}</span>}</td>
                      <td className="pr-3">{n.order ? <a href={`/admin/commandes/${n.order.id}`} className="font-semibold hover:underline">{n.order.code}</a> : "—"}</td>
                      <td><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
