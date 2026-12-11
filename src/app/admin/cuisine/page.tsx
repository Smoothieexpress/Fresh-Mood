import { setOrderStatusAction } from "@/actions/admin";
import { AutoRefresh } from "@/components/AutoRefresh";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/permissions";

export const metadata = { title: "Cuisine" };

const ALLERGY_WORDS = /allerg|arachide|gluten|lactose|sans /i;

export default async function KitchenBoard() {
  const user = await requirePermission("kitchen.view");
  const orders = await db.order.findMany({
    where: { status: { in: ["CONFIRMED", "PREPARING", "READY"] } },
    orderBy: { createdAt: "asc" },
    include: { items: { include: { options: true } } },
  });
  const cols = [
    { status: "CONFIRMED", title: "À préparer", tone: "bg-sun-300", next: "PREPARING", label: "Commencer" },
    { status: "PREPARING", title: "En préparation", tone: "bg-orange-200", next: "READY", label: "Marquer prête" },
    { status: "READY", title: "Prêtes", tone: "bg-mint-200", next: null, label: "" },
  ] as const;
  const canUpdate = can(user.role, "kitchen.update");

  return (
    <div className="-m-4 min-h-screen bg-ink p-4 md:-m-8 md:p-6">
      <AutoRefresh seconds={10} />
      <h1 className="mb-4 text-3xl font-extrabold text-white">Cuisine</h1>
      <div className="grid gap-4 lg:grid-cols-3">
        {cols.map((c) => {
          const list = orders.filter((o) => o.status === c.status);
          return (
            <section key={c.status} className="flex flex-col gap-3">
              <h2 className={`rounded-xl px-4 py-2 font-bold text-ink ${c.tone}`}>{c.title} · {list.length}</h2>
              {list.length === 0 && <p className="text-sm text-mint-100/70">Rien pour le moment.</p>}
              {list.map((o) => {
                const minutes = Math.round((Date.now() - o.createdAt.getTime()) / 60000);
                const notes = [o.note, ...o.items.map((i) => i.note)].filter(Boolean) as string[];
                return (
                  <article key={o.id} className={`flex flex-col gap-2 rounded-2xl bg-white p-4 ${minutes > 30 && c.status !== "READY" ? "ring-4 ring-red-400" : ""}`}>
                    <div className="flex items-baseline justify-between"><strong className="font-display text-2xl">{o.code}</strong><span className="text-sm text-muted">{formatDateTime(o.createdAt).split(" ")[1]} · {minutes} min</span></div>
                    <p className="text-sm font-semibold text-muted">{o.fulfillment === "DELIVERY" ? `Livraison · ${o.zoneName ?? ""}` : "Retrait"}</p>
                    <ul className="flex flex-col gap-1.5">
                      {o.items.map((it) => (
                        <li key={it.id}><strong className="text-lg">{it.quantity} × {it.productName}</strong>{it.options.length > 0 && <span className="block text-[15px]">{it.options.map((x) => x.optionName).join(" · ")}</span>}</li>
                      ))}
                    </ul>
                    {notes.map((n, i) => (
                      <p key={i} className={`rounded-lg px-3 py-2 text-sm font-semibold ${ALLERGY_WORDS.test(n) ? "bg-red-100 text-red-900" : "bg-mint-50"}`}>{n}</p>
                    ))}
                    {c.next && canUpdate && (
                      <form action={setOrderStatusAction}>
                        <input type="hidden" name="orderId" value={o.id} />
                        <input type="hidden" name="to" value={c.next} />
                        <input type="hidden" name="back" value="/admin/cuisine" />
                        <button className="mt-1 h-14 w-full rounded-xl bg-mint-700 text-lg font-bold text-white hover:bg-mint-800">{c.label}</button>
                      </form>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
