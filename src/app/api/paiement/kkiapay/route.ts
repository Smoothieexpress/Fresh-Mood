import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { confirmKkiapayPayment } from "@/lib/payments";
import { paymentMode } from "@/lib/settings";

const body = z.object({ token: z.string().min(10).max(100), transactionId: z.string().trim().min(3).max(100) });

/** Appelé par la page de suivi après la fenêtre KKiaPay : le serveur vérifie lui-même la transaction. */
export async function POST(req: Request) {
  if (paymentMode() !== "live") return NextResponse.json({ ok: false, error: "Paiement en ligne désactivé." }, { status: 400 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  const order = await db.order.findUnique({ where: { trackingToken: parsed.data.token }, select: { id: true } });
  if (!order) return NextResponse.json({ ok: false, error: "Commande introuvable." }, { status: 404 });
  const result = await confirmKkiapayPayment(order.id, parsed.data.transactionId, null);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
