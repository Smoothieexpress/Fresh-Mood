import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ask, assistantStatus, loadConversation, MAX_QUESTION_LENGTH, quotaFor, type Who } from "@/lib/assistant/chat";
import { getCurrentUser } from "@/lib/auth";

export const maxDuration = 60;

const VID = "fm_vid";

async function identify(create: boolean): Promise<{ who: Who; newVid?: string }> {
  const user = await getCurrentUser();
  if (user) return { who: { userId: user.id, visitorId: null } };
  const jar = await cookies();
  const existing = jar.get(VID)?.value;
  if (existing && /^[a-f0-9]{32}$/.test(existing)) return { who: { userId: null, visitorId: existing } };
  if (!create) return { who: { userId: null, visitorId: null } };
  const vid = randomBytes(16).toString("hex");
  return { who: { userId: null, visitorId: vid }, newVid: vid };
}

function withCookie(res: NextResponse, vid?: string) {
  if (vid) res.cookies.set(VID, vid, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365, path: "/" });
  return res;
}

export async function GET() {
  const { enabled } = await assistantStatus();
  if (!enabled) return NextResponse.json({ enabled: false });
  const { who } = await identify(false);
  const [conv, quota] = await Promise.all([who.userId || who.visitorId ? loadConversation(who) : null, quotaFor(who)]);
  return NextResponse.json({ enabled: true, loggedIn: Boolean(who.userId), conversation: conv, quota });
}

const body = z.object({ message: z.string().min(1).max(MAX_QUESTION_LENGTH * 2), conversationId: z.string().max(40).optional() });

export async function POST(req: Request) {
  // Un autre site ne doit pas pouvoir consommer le quota d'un client.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ ok: false, error: "Origine refusée." }, { status: 403 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Message invalide." }, { status: 400 });
  const { who, newVid } = await identify(true);
  const result = await ask(who, parsed.data.message, parsed.data.conversationId);
  return withCookie(NextResponse.json(result), newVid);
}
