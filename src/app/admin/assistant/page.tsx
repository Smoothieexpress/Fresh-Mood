import Link from "next/link";
import { PageHeader, Panel } from "@/components/admin/ui";
import { assistantConfigured, assistantModel } from "@/lib/assistant/config";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getSettings, intSetting } from "@/lib/settings";
import { addDays, beninDay } from "@/lib/subscriptions";

export const metadata = { title: "Assistant IA" };

/** Tarifs publics en dollars par million de jetons (entrée, sortie, lecture du cache). Estimation seulement. */
const PRICES: Record<string, [number, number, number]> = {
  "claude-opus-5-5": [4, 20, 0.2],
  "claude-sonnet-5-5": [2, 10, 0.1],
  "claude-haiku-5-5": [0.1, 0.5, 0.01],
};

export default async function AssistantAdmin({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requirePermission("assistant.view");
  const sp = await searchParams;
  const settings = await getSettings();
  const model = assistantModel();
  const today = beninDay(new Date());
  const week = addDays(today, -6);
  const [todayQ, weekQ, usage, conversations, open] = await Promise.all([
    db.assistantMessage.count({ where: { role: "user", createdAt: { gte: today } } }),
    db.assistantMessage.count({ where: { role: "user", createdAt: { gte: week } } }),
    db.assistantMessage.aggregate({ where: { role: "assistant", createdAt: { gte: week } }, _sum: { inputTokens: true, outputTokens: true, cachedTokens: true } }),
    db.assistantConversation.findMany({
      orderBy: { updatedAt: "desc" }, take: 30,
      include: { user: { select: { name: true } }, _count: { select: { messages: true } }, messages: { where: { role: "user" }, orderBy: { createdAt: "asc" }, take: 1, select: { text: true } } },
    }),
    sp.c ? db.assistantConversation.findUnique({ where: { id: sp.c }, include: { user: { select: { name: true, phone: true } }, messages: { orderBy: { createdAt: "asc" } } } }) : null,
  ]);
  const price = PRICES[model];
  const inT = usage._sum.inputTokens ?? 0, outT = usage._sum.outputTokens ?? 0, cacheT = usage._sum.cachedTokens ?? 0;
  const cost = price ? (inT * price[0] + outT * price[1] + cacheT * price[2]) / 1_000_000 : null;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Assistant IA « Mood »" sub={`Modèle : ${model} · ${assistantConfigured() ? "clé API configurée" : "clé API ABSENTE (l'assistant est masqué)"} · ${settings.assistantEnabled === "true" ? "activé" : "désactivé"}`} action={<Link href="/admin/reglages#assistant" className="rounded-xl bg-ink px-4 py-2.5 font-bold text-white">Réglages & quotas</Link>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Questions aujourd'hui", `${todayQ} / ${intSetting(settings, "assistantDailyBudget", 300)}`],
          ["Questions sur 7 jours", String(weekQ)],
          ["Jetons 7 j (entrée / sortie)", `${(inT / 1000).toFixed(1)} k / ${(outT / 1000).toFixed(1)} k`],
          ["Coût estimé 7 j", cost === null ? "tarif inconnu" : `≈ ${cost.toFixed(2)} $`],
        ].map(([l, v]) => <div key={l} className="rounded-2xl bg-white p-5"><p className="text-sm text-muted">{l}</p><p className="mt-1 text-2xl font-extrabold">{v}</p></div>)}
      </div>
      <p className="text-sm text-muted">Quotas : {settings.assistantDailyLimitUser} questions/jour par client connecté, {settings.assistantDailyLimitVisitor} par visiteur, {settings.assistantDailyBudget} pour tout le site. Le coût est une estimation à partir des jetons ; la facture réelle est sur la console Anthropic. Jetons lus depuis le cache (moins chers) : {(cacheT / 1000).toFixed(1)} k.</p>
      {open && (
        <Panel title={`Conversation — ${open.user ? `${open.user.name} (${open.user.phone})` : "visiteur"}`}>
          <div className="flex flex-col gap-2 text-sm">
            {open.messages.map((m) => (
              <div key={m.id} className={m.role === "user" ? "rounded-xl bg-mint-50 p-3" : "rounded-xl border border-mint-100 p-3"}>
                <p className="text-xs text-muted">{m.role === "user" ? "Client" : "Mood"} · {formatDateTime(m.createdAt)}{m.role === "assistant" && ` · ${m.inputTokens + m.cachedTokens} / ${m.outputTokens} jetons`}</p>
                <p className="whitespace-pre-wrap">{m.text}</p>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <Panel title="Dernières conversations">
        {conversations.length === 0 ? <p className="text-sm text-muted">Aucune conversation.</p> : (
          <ul className="flex flex-col divide-y divide-mint-50 text-sm">
            {conversations.map((c) => (
              <li key={c.id} className="py-2.5">
                <Link href={`/admin/assistant?c=${c.id}`} className="font-bold hover:underline">{c.user?.name ?? "Visiteur"}</Link>
                <span className="text-muted"> · {formatDateTime(c.updatedAt)} · {c._count.messages} message(s)</span>
                {c.messages[0] && <p className="truncate text-muted">« {c.messages[0].text} »</p>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
