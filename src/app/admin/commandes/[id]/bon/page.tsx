import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Bon de préparation" };

export default async function PrepSlip({ params }: PageProps<"/admin/commandes/[id]/bon">) {
  await requirePermission("kitchen.view");
  const order = await db.order.findUnique({ where: { id: (await params).id }, include: { items: { include: { options: true } } } });
  if (!order) notFound();
  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-[15px]">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">{order.code}</h1><PrintButton /></div>
      <p className="text-muted">{formatDateTime(order.createdAt)} · {order.fulfillment === "DELIVERY" ? `Livraison ${order.zoneName ?? ""}` : "Retrait"}</p>
      <ul className="mt-4 flex flex-col gap-3">
        {order.items.map((it) => (
          <li key={it.id} className="border-b border-dashed pb-2">
            <p className="text-lg font-bold">{it.quantity} × {it.productName}</p>
            {it.options.map((o) => <p key={o.id}>– {o.groupName} : {o.optionName}</p>)}
            {it.note && <p className="font-bold">NOTE : {it.note}</p>}
          </li>
        ))}
      </ul>
      {order.note && <p className="mt-3 font-bold">CLIENT : {order.note}</p>}
    </div>
  );
}
