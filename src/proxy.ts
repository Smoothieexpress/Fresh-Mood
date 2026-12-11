import { NextResponse, type NextRequest } from "next/server";

/**
 * Accès caché à l'administration.
 * - /acces/<ADMIN_ACCESS_KEY> pose un cookie d'accès (1 an) puis envoie vers /admin.
 * - Sans ce cookie, /admin et /api/admin répondent « page introuvable » :
 *   l'administration n'est ni visible ni devinable depuis le site public.
 * - La connexion (téléphone + mot de passe) reste obligatoire en plus.
 * Si ADMIN_ACCESS_KEY n'est pas défini (développement local), l'accès n'est pas filtré.
 */
const COOKIE = "fm_admin_gate";

async function digest(key: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`fm-admin:${key}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL("/page-introuvable", request.url), { status: 404 });
}

export async function proxy(request: NextRequest) {
  const key = process.env.ADMIN_ACCESS_KEY;
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/acces/")) {
    if (!key || pathname.slice("/acces/".length) !== key) return notFound(request);
    const res = NextResponse.redirect(new URL("/admin", request.url));
    res.cookies.set(COOKIE, await digest(key), {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  }

  if (!key) return NextResponse.next();
  if (request.cookies.get(COOKIE)?.value !== (await digest(key))) return notFound(request);
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*", "/acces/:path*"],
};
