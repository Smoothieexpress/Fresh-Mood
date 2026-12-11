import Link from "next/link";

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-5 ${className}`}>
      {title && <h2 className="mb-3 text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}

export function ButtonLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-xl bg-mint-700 px-4 py-2.5 font-bold text-white hover:bg-mint-800">
      {children}
    </Link>
  );
}

export function ErrorBanner({ message }: { message?: string | string[] }) {
  if (!message || Array.isArray(message)) return null;
  return <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 font-semibold text-red-900">{message}</p>;
}

export const inputCls = "h-11 w-full rounded-xl border border-mint-200 bg-white px-3 text-[15px]";
export const labelCls = "flex flex-col gap-1 text-sm font-semibold";
