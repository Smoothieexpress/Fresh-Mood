import { saveSettingsAction } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { getSettings, paymentMode } from "@/lib/settings";

export const metadata = { title: "Réglages" };

export default async function SettingsAdmin() {
  await requirePermission("settings.manage");
  const s = await getSettings();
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
        </ActionForm>
      </Panel>
      <Panel title="Paiement en ligne">
        <p className="text-sm">Mode actuel : <strong>{paymentMode() === "live" ? "réel" : "démonstration"}</strong>.</p>
        <p className="mt-1 text-sm text-muted">Le branchement d&apos;un prestataire (FedaPay ou KKiaPay) se fait par le développeur avec les clés du compte marchand, stockées dans les variables d&apos;environnement du serveur — jamais ici.</p>
      </Panel>
    </div>
  );
}
