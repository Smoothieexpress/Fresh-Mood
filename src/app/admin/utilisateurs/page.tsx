import { createStaffAction, resetPasswordAction, updateUserAction } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { ErrorBanner, PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

export const metadata = { title: "Utilisateurs" };

const STAFF_ROLES = Object.keys(ROLE_LABELS).filter((r) => r !== "CUSTOMER") as Role[];

export default async function UsersAdmin({ searchParams }: PageProps<"/admin/utilisateurs">) {
  await requirePermission("users.manage");
  const err = (await searchParams).erreur;
  const staff = await db.user.findMany({ where: { role: { not: "CUSTOMER" } }, orderBy: { createdAt: "asc" } });
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Utilisateurs et rôles" sub="Chaque rôle n'accède qu'à ce dont il a besoin." />
      <ErrorBanner message={err} />
      <Panel title="Équipe">
        <ul className="flex flex-col divide-y divide-mint-50">
          {staff.map((u) => (
            <li key={u.id} className="flex flex-col gap-2 py-3">
              <form action={updateUserAction} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="id" value={u.id} />
                <div className="min-w-48 flex-1"><p className="font-bold">{u.name}</p><p className="text-sm text-muted">{u.phone}</p></div>
                <label className="sr-only" htmlFor={`r-${u.id}`}>Rôle</label>
                <select id={`r-${u.id}`} name="role" defaultValue={u.role} className="h-10 rounded-xl border border-mint-200 px-2 text-sm">
                  {[...STAFF_ROLES, "CUSTOMER" as Role].map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
                <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="isActive" defaultChecked={u.isActive} className="h-4 w-4 accent-mint-700" />Actif</label>
                <button className="rounded-xl bg-ink px-3 py-2 text-sm font-bold text-white">Mettre à jour</button>
              </form>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-mint-800">Définir un mot de passe provisoire</summary>
                <ActionForm action={resetPasswordAction} className="mt-2 max-w-md" submit="Enregistrer">
                  <input type="hidden" name="id" value={u.id} />
                  <input name="password" type="text" minLength={10} required placeholder="10 caractères minimum" className={inputCls} aria-label="Nouveau mot de passe" />
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Ajouter un membre de l'équipe">
        <ActionForm action={createStaffAction} submit="Créer le compte" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className={labelCls}>Nom<input name="name" required className={inputCls} /></label>
            <label className={labelCls}>Téléphone<input name="phone" type="tel" required className={inputCls} /></label>
            <label className={labelCls}>Rôle<select name="role" className={inputCls}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></label>
            <label className={labelCls}>Mot de passe provisoire<input name="password" type="text" minLength={10} required className={inputCls} /></label>
          </div>
        </ActionForm>
      </Panel>
    </div>
  );
}
