import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { diagnoseKkiapayKeys, verifyKkiapayTransaction } from "@/lib/kkiapay";

function mockApi(body: Record<string, unknown>, status = 200) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("vérification KKiaPay côté serveur", () => {
  beforeEach(() => {
    process.env.KKIAPAY_PUBLIC_KEY = "pub";
    process.env.KKIAPAY_PRIVATE_KEY = "priv";
    process.env.KKIAPAY_SECRET_KEY = "sec";
    delete process.env.KKIAPAY_API_BASE;
    delete process.env.KKIAPAY_SANDBOX;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("accepte un paiement réussi du bon montant et envoie les clés en en-têtes (bac à sable par défaut)", async () => {
    const fn = mockApi({ status: "SUCCESS", amount: 5680, state: "PAY-ABC" });
    const r = await verifyKkiapayTransaction("tx1", 5680, "PAY-ABC");
    expect(r.ok).toBe(true);
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api-sandbox.kkiapay.me/api/v1/transactions/status");
    expect(init.headers).toMatchObject({ "x-api-key": "pub", "x-private-key": "priv", "x-secret-key": "sec" });
    expect(JSON.parse(String(init.body))).toEqual({ transactionId: "tx1" });
  });

  it("utilise l'API de production quand KKIAPAY_SANDBOX=false", async () => {
    process.env.KKIAPAY_SANDBOX = "false";
    const fn = mockApi({ status: "SUCCESS", amount: 100 });
    await verifyKkiapayTransaction("tx", 100);
    expect((fn.mock.calls[0] as unknown as [string])[0]).toBe("https://api.kkiapay.me/api/v1/transactions/status");
  });

  it("refuse un paiement échoué, un mauvais montant, une autre référence ou une erreur HTTP", async () => {
    mockApi({ status: "FAILED", amount: 5680 });
    expect((await verifyKkiapayTransaction("t", 5680)).ok).toBe(false);
    mockApi({ status: "SUCCESS", amount: 100 });
    expect((await verifyKkiapayTransaction("t", 5680)).ok).toBe(false);
    mockApi({ status: "SUCCESS", amount: 5680, state: "PAY-OTHER" });
    expect((await verifyKkiapayTransaction("t", 5680, "PAY-ABC")).ok).toBe(false);
    mockApi({ reason: "not found" }, 404);
    expect((await verifyKkiapayTransaction("t", 5680)).ok).toBe(false);
  });

  it("refuse tout si les clés ne sont pas configurées", async () => {
    delete process.env.KKIAPAY_SECRET_KEY;
    const fn = mockApi({ status: "SUCCESS", amount: 1 });
    expect((await verifyKkiapayTransaction("t", 1)).ok).toBe(false);
    expect(fn).not.toHaveBeenCalled();
  });

  it("ignore les espaces collés avec les clés", async () => {
    process.env.KKIAPAY_PUBLIC_KEY = "  pub\n";
    const fn = mockApi({ status: "SUCCESS", amount: 100 });
    await verifyKkiapayTransaction("tx", 100);
    expect((fn.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({ "x-api-key": "pub" });
  });

  it("diagnostic : teste les modes test et réel sans exposer les clés privées", async () => {
    process.env.KKIAPAY_PUBLIC_KEY = "abcd1234567890wxyz";
    const fn = vi.fn(async (url: string) =>
      url.includes("sandbox") ? new Response('{"message":"transaction not found"}', { status: 404 }) : new Response('{"message":"unauthorized"}', { status: 401 }));
    vi.stubGlobal("fetch", fn);
    const d = await diagnoseKkiapayKeys();
    expect(d.publicKeyHint).toBe("abcd…wxyz (18 caractères)");
    expect(d.checks).toEqual([
      expect.objectContaining({ mode: "test", accepted: true, httpStatus: 404 }),
      expect.objectContaining({ mode: "réel", accepted: false, httpStatus: 401 }),
    ]);
    expect(JSON.stringify(d)).not.toContain("priv");
    expect(JSON.stringify(d)).not.toContain("sec");
  });
});
