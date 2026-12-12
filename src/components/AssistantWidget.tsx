"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Msg = { id: string; role: "user" | "assistant"; text: string };
type Quota = { used: number; limit: number; remaining: number };

const SUGGESTIONS_VISITOR = ["Que me conseilles-tu pour perdre du poids ?", "Quel smoothie après le sport ?", "Comment fonctionne la livraison ?"];
const SUGGESTIONS_USER = ["Que me recommandes-tu aujourd'hui ?", "Où en est ma dernière commande ?", "Combien j'ai de points ?"];

/** Rendu sûr : texte brut, **gras**, listes et liens internes [texte](/chemin) uniquement. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        const bullet = /^\s*[-•*]\s+/.test(line);
        const content = line.replace(/^\s*[-•*]\s+/, "");
        const parts = content.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]*\))/g).map((p, j) => {
          const bold = /^\*\*([^*]+)\*\*$/.exec(p);
          if (bold) return <strong key={j}>{bold[1]}</strong>;
          const link = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(p);
          if (link) return <Link key={j} href={link[2]} className="font-semibold text-mint-800 underline">{link[1]}</Link>;
          return p;
        });
        if (!line.trim()) return <div key={i} className="h-2" />;
        return bullet ? <p key={i} className="flex gap-2"><span aria-hidden="true">•</span><span>{parts}</span></p> : <p key={i}>{parts}</p>;
      })}
    </>
  );
}

export function AssistantWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [quota, setQuota] = useState<Quota | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || loaded) return;
    fetch("/api/assistant").then((r) => r.json()).then((d) => {
      setLoaded(true);
      setEnabled(Boolean(d.enabled));
      if (!d.enabled) return;
      setLoggedIn(d.loggedIn);
      setQuota(d.quota);
      if (d.conversation) { setConversationId(d.conversation.id); setMessages(d.conversation.messages); }
    }).catch(() => { setLoaded(true); setError("Connexion impossible."); });
  }, [open, loaded]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy, open]);

  if (pathname.startsWith("/commande")) return null; // pas de distraction pendant le paiement

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setError("");
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", text: q }]);
    try {
      const r = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: q, conversationId }) });
      const d = await r.json();
      if (d.quota) setQuota(d.quota);
      if (d.ok) {
        setConversationId(d.conversationId);
        setMessages((m) => [...m, { id: `a-${Date.now()}`, role: "assistant", text: d.reply }]);
      } else {
        setMessages((m) => m.slice(0, -1));
        setInput(q);
        setError(d.error ?? "Erreur.");
      }
    } catch {
      setMessages((m) => m.slice(0, -1));
      setInput(q);
      setError("Connexion perdue. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  const empty = quota?.remaining === 0;
  const suggestions = loggedIn ? SUGGESTIONS_USER : SUGGESTIONS_VISITOR;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-24 right-5 z-40 flex h-14 items-center gap-2 rounded-full bg-ink pl-4 pr-5 font-bold text-white shadow-lg shadow-black/25 transition hover:scale-105"
          aria-label="Ouvrir l'assistant Fresh Mood"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-mint-400 text-lg text-ink" aria-hidden="true">✦</span>
          <span className="hidden sm:inline">Demande à Mood</span>
        </button>
      )}
      {open && (
        <section role="dialog" aria-label="Assistant Fresh Mood" className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[620px] sm:max-h-[85dvh] sm:w-[400px] sm:rounded-3xl">
          <header className="flex items-center justify-between gap-3 bg-ink px-5 py-4 text-white">
            <div>
              <p className="font-display text-lg font-extrabold">Mood <span className="text-mint-300">✦</span></p>
              <p className="text-xs text-mint-100">Assistant Fresh Mood · menu, commandes, nutrition</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="flex size-9 items-center justify-center rounded-full bg-white/10 text-xl" aria-label="Fermer">×</button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F6FAF8] p-4 text-[15px] leading-relaxed [overflow-wrap:anywhere]" aria-live="polite">
            {!enabled ? (
              <p className="rounded-2xl bg-white p-4">L&apos;assistant n&apos;est pas disponible pour le moment. Écris-nous sur WhatsApp !</p>
            ) : (
              <>
                <div className="rounded-2xl rounded-tl-md bg-white p-3.5 shadow-sm">
                  <p>Salut ! Je suis <strong>Mood</strong>. Je t&apos;aide à choisir ton repas, je réponds à tes questions sur la nutrition et je connais tout Fresh Mood.{loggedIn ? " Je vois aussi tes commandes et ton abonnement pour te conseiller." : ""}</p>
                </div>
                {messages.map((m) => (
                  <div key={m.id} className={m.role === "user" ? "ml-10 rounded-2xl rounded-tr-md bg-mint-700 p-3.5 text-white" : "mr-6 rounded-2xl rounded-tl-md bg-white p-3.5 shadow-sm"}>
                    {m.role === "user" ? <p className="whitespace-pre-wrap">{m.text}</p> : <div className="space-y-1"><RichText text={m.text} /></div>}
                  </div>
                ))}
                {busy && <div className="mr-6 w-16 rounded-2xl bg-white p-3.5 shadow-sm" aria-label="Mood écrit"><span className="animate-pulse tracking-widest">•••</span></div>}
                {messages.length === 0 && !busy && loaded && !empty && (
                  <div className="flex flex-col gap-2 pt-1">
                    {suggestions.map((s) => <button key={s} type="button" onClick={() => send(s)} className="rounded-xl border border-mint-200 bg-white px-3 py-2 text-left text-sm font-semibold hover:bg-mint-50">{s}</button>)}
                  </div>
                )}
                {error && <p role="alert" className="rounded-xl bg-sun-100 p-3 text-sm font-semibold">{error}</p>}
                <div ref={endRef} />
              </>
            )}
          </div>

          {enabled && (
            <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="border-t border-mint-100 bg-white p-3">
              <div className="flex items-end gap-2">
                <label htmlFor="mood-q" className="sr-only">Ta question</label>
                <textarea
                  id="mood-q" rows={1} maxLength={600} value={input} disabled={busy || empty}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
                  placeholder={empty ? "Quota du jour atteint" : "Pose ta question…"}
                  className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-mint-200 px-3 py-2.5"
                />
                <button disabled={busy || empty || !input.trim()} className="h-11 rounded-xl bg-mint-700 px-4 font-bold text-white disabled:opacity-40">Envoyer</button>
              </div>
              <p className="mt-1.5 text-center text-[11px] text-muted">
                {quota ? `${quota.remaining} question(s) restante(s) aujourd'hui` : " "}
                {!loggedIn && quota && <> · <Link href="/connexion" className="underline">connecte-toi</Link> pour plus</>}
                {" · "}Conseils généraux, pas un avis médical.
              </p>
            </form>
          )}
        </section>
      )}
    </>
  );
}
