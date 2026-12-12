import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { getSettings, intSetting } from "@/lib/settings";
import { beninDay, formatDay } from "@/lib/subscriptions";
import { assistantConfigured, assistantModel } from "./config";
import { buildSystemPrompt } from "./knowledge";
import { assistantTools, runTool } from "./tools";

export const MAX_QUESTION_LENGTH = 600;
const HISTORY_MESSAGES = 10; // contexte envoyé au modèle (coût maîtrisé)
const MAX_TOOL_ROUNDS = 4;
/** Modèles qui acceptent le repli serveur en cas de refus de sécurité. */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

export type Who = { userId: string | null; visitorId: string | null };
export type Quota = { used: number; limit: number; remaining: number };

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ maxRetries: 2, timeout: 60_000 }));

export async function assistantStatus(): Promise<{ enabled: boolean }> {
  const settings = await getSettings();
  return { enabled: assistantConfigured() && settings.assistantEnabled === "true" };
}

function whoWhere(who: Who) {
  return who.userId ? { userId: who.userId } : { visitorId: who.visitorId ?? "__none__" };
}

export async function quotaFor(who: Who): Promise<Quota> {
  const settings = await getSettings();
  const limit = who.userId ? intSetting(settings, "assistantDailyLimitUser", 15) : intSetting(settings, "assistantDailyLimitVisitor", 5);
  const used = await db.assistantMessage.count({ where: { role: "user", createdAt: { gte: beninDay(new Date()) }, conversation: whoWhere(who) } });
  return { used, limit, remaining: Math.max(0, limit - used) };
}

export async function loadConversation(who: Who) {
  const conv = await db.assistantConversation.findFirst({
    where: whoWhere(who), orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 30, select: { id: true, role: true, text: true } } },
  });
  return conv ? { id: conv.id, messages: conv.messages.reverse() } : null;
}

/** Contexte du client (hors cache) : il est reconnu dès le premier message. */
async function customerContext(userId: string | null): Promise<string> {
  const today = `Nous sommes le ${formatDay(beninDay(new Date()))} (heure du Bénin).`;
  if (!userId) return `${today}\nLa personne n'est PAS connectée : tu ne connais pas ses commandes. Pour des conseils personnalisés, propose-lui de se connecter (/connexion).`;
  const [user, orders, activeSub] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, loyaltyPoints: true, createdAt: true } }),
    db.order.count({ where: { userId, status: { notIn: ["CANCELLED", "REFUNDED"] } } }),
    db.subscription.findFirst({ where: { userId, status: { in: ["ACTIVE", "PAUSED", "PENDING_PAYMENT"] } }, orderBy: { createdAt: "desc" }, select: { planName: true, status: true, price: true } }),
  ]);
  const first = user?.name.split(" ")[0] ?? "";
  return `${today}\nClient connecté : ${first} (utilise son prénom). ${orders} commande(s) passée(s). ${user?.loyaltyPoints ?? 0} point(s) fidélité.${activeSub ? ` Abonnement : ${activeSub.planName} (${activeSub.status}, ${fcfa(activeSub.price)}).` : " Pas d'abonnement en cours."}\nPour personnaliser, appelle get_my_habits / get_my_orders / get_my_subscriptions au besoin (une seule fois par sujet).`;
}

export type AskResult = { ok: true; reply: string; conversationId: string; quota: Quota } | { ok: false; error: string; quota?: Quota };

export async function ask(who: Who, question: string, conversationId?: string): Promise<AskResult> {
  const { enabled } = await assistantStatus();
  if (!enabled) return { ok: false, error: "L'assistant n'est pas disponible pour le moment." };
  const text = question.trim().slice(0, MAX_QUESTION_LENGTH);
  if (text.length < 2) return { ok: false, error: "Écris ta question." };

  const settings = await getSettings();
  const budget = intSetting(settings, "assistantDailyBudget", 300);
  const today = beninDay(new Date());

  let conv = conversationId ? await db.assistantConversation.findFirst({ where: { id: conversationId, ...whoWhere(who) } }) : null;
  conv ??= await db.assistantConversation.create({ data: { userId: who.userId, visitorId: who.userId ? null : who.visitorId } });

  // On enregistre d'abord la question, puis on compte : deux requêtes simultanées ne dépassent pas le quota.
  const userMsg = await db.assistantMessage.create({ data: { conversationId: conv.id, role: "user", text } });
  const [quota, siteToday] = await Promise.all([
    quotaFor(who),
    db.assistantMessage.count({ where: { role: "user", createdAt: { gte: today } } }),
  ]);
  if (quota.used > quota.limit || siteToday > budget) {
    await db.assistantMessage.delete({ where: { id: userMsg.id } });
    const q = { ...quota, used: Math.min(quota.used - 1, quota.limit), remaining: 0 };
    return {
      ok: false, quota: q,
      error: siteToday > budget
        ? "L'assistant a beaucoup travaillé aujourd'hui ! Reviens demain, ou écris-nous sur WhatsApp."
        : who.userId
          ? `Tu as utilisé tes ${quota.limit} questions du jour. Reviens demain, ou écris-nous sur WhatsApp.`
          : `Tu as utilisé tes ${quota.limit} questions du jour. Crée un compte ou connecte-toi pour en avoir plus, ou reviens demain.`,
    };
  }

  const history = await db.assistantMessage.findMany({
    where: { conversationId: conv.id, id: { not: userMsg.id } }, orderBy: { createdAt: "desc" }, take: HISTORY_MESSAGES, select: { role: true, text: true },
  });
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [];
  for (const m of history.reverse()) {
    const role = m.role === "assistant" ? "assistant" : "user";
    // L'API exige l'alternance ; on fusionne deux messages consécutifs du même rôle.
    const last = messages[messages.length - 1];
    if (last && last.role === role && typeof last.content === "string") last.content += `\n\n${m.text}`;
    else messages.push({ role, content: m.text });
  }
  if (messages[0]?.role === "assistant") messages.shift();
  const lastMsg = messages[messages.length - 1];
  if (lastMsg?.role === "user" && typeof lastMsg.content === "string") lastMsg.content += `\n\n${text}`;
  else messages.push({ role: "user", content: text });

  const model = assistantModel();
  const [system, context] = await Promise.all([buildSystemPrompt(), customerContext(who.userId)]);
  const tools = assistantTools(Boolean(who.userId));
  let inputTokens = 0, outputTokens = 0, cachedTokens = 0;
  let reply = "";

  try {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const res = await anthropic().beta.messages.create({
        model,
        max_tokens: 2000,
        system: [
          { type: "text", text: system, cache_control: { type: "ephemeral" } },
          { type: "text", text: context },
        ],
        tools: round < MAX_TOOL_ROUNDS ? tools : undefined,
        messages,
        output_config: { effort: "low" },
        ...(FALLBACK_MODELS.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      });
      inputTokens += res.usage.input_tokens + (res.usage.cache_creation_input_tokens ?? 0);
      cachedTokens += res.usage.cache_read_input_tokens ?? 0;
      outputTokens += res.usage.output_tokens;

      if (res.stop_reason === "refusal") { reply = "Je ne peux pas répondre à cette demande. Je reste dispo pour tes questions sur Fresh Mood, la nutrition et le bien-être !"; break; }
      const textOut = res.content.filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim();
      const calls = res.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === "tool_use");
      if (res.stop_reason === "tool_use" && calls.length) {
        messages.push({ role: "assistant", content: res.content });
        const results = await Promise.all(calls.map(async (c) => ({
          type: "tool_result" as const, tool_use_id: c.id,
          content: await runTool(c.name, c.input, who.userId).catch(() => "Erreur en lisant les données."),
        })));
        messages.push({ role: "user", content: results });
        continue;
      }
      reply = textOut || "Désolé, je n'ai pas de réponse. Reformule ta question ou écris-nous sur WhatsApp.";
      if (res.stop_reason === "max_tokens") reply += " …";
      break;
    }
  } catch (err) {
    await db.assistantMessage.delete({ where: { id: userMsg.id } }).catch(() => {});
    if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.InternalServerError) {
      return { ok: false, error: "L'assistant est très sollicité. Réessaie dans un instant.", quota: await quotaFor(who) };
    }
    console.error("[assistant]", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
    return { ok: false, error: "L'assistant a eu un souci technique. Réessaie plus tard ou écris-nous sur WhatsApp.", quota: await quotaFor(who) };
  }
  if (!reply) reply = "Je n'ai pas pu terminer ma réponse. Peux-tu reformuler plus simplement ?";

  await db.$transaction([
    db.assistantMessage.create({ data: { conversationId: conv.id, role: "assistant", text: reply, inputTokens, outputTokens, cachedTokens } }),
    db.assistantConversation.update({ where: { id: conv.id }, data: { updatedAt: new Date() } }),
  ]);
  return { ok: true, reply, conversationId: conv.id, quota: await quotaFor(who) };
}
