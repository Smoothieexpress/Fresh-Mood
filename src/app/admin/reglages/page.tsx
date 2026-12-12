import { saveSettingsAction } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { getSettings, paymentMode } from "@/lib/settings";
import { smsProvider } from "@/lib/sms";
import { assistantConfigured } from "@/lib/assistant/config";
import { diagnoseKkiapayKeys, kkiapayConfig } from "@/lib/kkiapay";

export const metadata = { title: "Réglages" };

export default async function SettingsAdmin({ searchParams }: { searchParams: Promise<{ kkia?: string }> }) {
  await requirePermission("settings.manage");
  const s = await getSettings();
  const kk = kkiapayConfig();
  const diag = (await searchParams).kkia === "1" ? await diagnoseKkiapayKeys() : null;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Réglages" />
      <Panel>
        <ActionForm action={saveSettingsAction}>
          <div className="grid gap-4 md:grid-cols-2">
            <label className={labelCls}>Numéro WhatsApp (avec indicatif, chiffres uniquement)<input name="whatsappNumber" defaultValue={s.whatsappNumber} placeholder="22901XXXXXXXX" className={inputCls} /></label>
            <label className={labelCls}>Adresse de retrait<input name="pickupAddress" defaultValue={s.pickupAddress} className={inputCls} /></label>
            <label className={labelCls}>Lien Instagram<input name="instagramUrl" defaultValue={s.instagramUrl} placeholder="https://instagram.com/…" className={inputCls} /></label>
            <label className={labelCls}>Lien TikTok<input name="tiktokUrl" defaultValue={s.tiktokUrl} placeholder="https://tiktok.com/@…" className={inputCls} /></label>
            <label className={labelCls}>Lien Facebook<input name="facebookUrl" defaultValue={s.facebookUrl} placeholder="https://facebook.com/…" className={inputCls} /></label>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" name="cashOnDelivery" defaultChecked={s.cashOnDelivery === "true"} className="h-5 w-5 accent-mint-700" />Accepter le paiement à la livraison / au retrait</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="pickupEnabled" defaultChecked={s.pickupEnabled === "true"} className="h-5 w-5 accent-mint-700" />Proposer le retrait sur place</label>

          <h2 className="mt-4 text-lg font-bold">Notifications SMS</h2>
          <label className="flex items-center gap-2"><input type="checkbox" name="smsOrderUpdates" defaultChecked={s.smsOrderUpdates === "true"} className="h-5 w-5 accent-mint-700" />Prévenir le client par SMS à chaque étape (reçue, confirmée, en route, livrée)</label>
          <p className="text-sm text-muted">Fournisseur : <strong>{smsProvider() === "none" ? "aucun (messages seulement enregistrés dans Admin → Notifications)" : smsProvider()}</strong>. Le fournisseur et ses clés se règlent dans les variables d&apos;environnement du serveur.</p>

          <h2 className="mt-4 text-lg font-bold">Fidélité</h2>
          <label className="flex items-center gap-2"><input type="checkbox" name="loyaltyEnabled" defaultChecked={s.loyaltyEnabled === "true"} className="h-5 w-5 accent-mint-700" />Programme de fidélité actif</label>
          <div className="grid gap-4 md:grid-cols-4">
            <label className={labelCls}>Points par 100 F payés<input name="loyaltyEarnPer100" inputMode="numeric" defaultValue={s.loyaltyEarnPer100} className={inputCls} /></label>
            <label className={labelCls}>Valeur d&apos;un point (F)<input name="loyaltyPointValue" inputMode="numeric" defaultValue={s.loyaltyPointValue} className={inputCls} /></label>
            <label className={labelCls}>Minimum pour utiliser (points)<input name="loyaltyMinRedeem" inputMode="numeric" defaultValue={s.loyaltyMinRedeem} className={inputCls} /></label>
            <label className={labelCls}>Part max. du panier (%)<input name="loyaltyMaxPercent" inputMode="numeric" defaultValue={s.loyaltyMaxPercent} className={inputCls} /></label>
          </div>

          <h2 id="assistant" className="mt-4 scroll-mt-6 text-lg font-bold">Assistant IA</h2>
          <label className="flex items-center gap-2"><input type="checkbox" name="assistantEnabled" defaultChecked={s.assistantEnabled === "true"} className="h-5 w-5 accent-mint-700" />Afficher l&apos;assistant sur le site</label>
          <p className="text-sm text-muted">Clé API : <strong>{assistantConfigured() ? "configurée" : "absente — l'assistant reste masqué"}</strong>.</p>
          <div className="grid gap-4 md:grid-cols-3">
            <label className={labelCls}>Questions / jour (client connecté)<input name="assistantDailyLimitUser" inputMode="numeric" defaultValue={s.assistantDailyLimitUser} className={inputCls} /></label>
            <label className={labelCls}>Questions / jour (visiteur)<input name="assistantDailyLimitVisitor" inputMode="numeric" defaultValue={s.assistantDailyLimitVisitor} className={inputCls} /></label>
            <label className={labelCls}>Plafond / jour (tout le site)<input name="assistantDailyBudget" inputMode="numeric" defaultValue={s.assistantDailyBudget} className={inputCls} /></label>
          </div>
          <label className={labelCls}>Infos pour l&apos;assistant (horaires, nouveautés, consignes…)
            <textarea name="assistantNotes" defaultValue={s.assistantNotes} maxLength={3000} rows={5} className={`${inputCls} h-auto py-2`} placeholder="Ex. : Ouvert du lundi au samedi, 10 h – 21 h. Fermé le dimanche. Nouveau smoothie bissap-gingembre cette semaine." />
          </label>
        </ActionForm>
      </Panel>
      <Panel title="Paiement en ligne">
        <div id="paiement" className="scroll-mt-6" />
        <p className="text-sm">Mode actuel : <strong>{paymentMode() === "live" ? "réel (KKiaPay)" : "démonstration"}</strong>{kk && <> · KKiaPay en mode <strong>{kk.sandbox ? "test (bac à sable)" : "réel"}</strong></>}.</p>
        <p className="mt-1 text-sm text-muted">Les clés KKiaPay se mettent dans les variables d&apos;environnement Vercel — jamais ici.</p>
        {kk && <a href="?kkia=1#paiement" className="mt-3 inline-flex h-11 items-center rounded-xl bg-mint-700 px-4 font-bold text-white">Tester les clés KKiaPay</a>}
        {diag && (
          <div className="mt-3 flex flex-col gap-2 text-sm">
            <p>Clé publique utilisée : <strong>{diag.publicKeyHint}</strong> — comparez le début et la fin avec la clé affichée chez KKiaPay.</p>
            {diag.sameKeys && <p className="rounded-xl bg-red-50 p-3 font-semibold text-red-800">Deux des trois clés sont identiques : une clé a été collée deux fois.</p>}
            <ul className="flex flex-col gap-1">
              {diag.checks.map((c) => (
                <li key={c.mode} className={`rounded-xl p-3 ${c.accepted ? "bg-mint-50 text-mint-900" : "bg-red-50 text-red-800"}`}>
                  <strong>Clés {c.accepted ? "acceptées" : "refusées"} en mode {c.mode}</strong> (HTTP {c.httpStatus ?? "—"})
                  <span className="block text-xs opacity-80 [overflow-wrap:anywhere]">{c.detail}</span>
                </li>
              ))}
            </ul>
            <p className="text-muted">Le site est réglé en mode {kk?.sandbox ? "test" : "réel"} : les clés doivent être acceptées dans ce mode-là.</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
