import { describe, expect, it } from "vitest";
import { aiDecision, defaultPolicy, normalizePolicy, prepareForAi, revokedPolicy, sanitizeForAi, type AiPolicy } from "@/lib/ai-policy";

const product = (classification: number, isDemo = false, id = "p") => ({ id, classification, isDemo });
const authorized = (extra: Partial<AiPolicy> = {}): AiPolicy => ({ ...defaultPolicy(), authorized: true, provider: "lovable", ...extra });

describe("AI use policy by classification", () => {
  it("starts with no provider: nothing is sent anywhere", () => {
    expect(aiDecision(defaultPolicy(), product(0, true)).allowed).toBe(false);
    expect(aiDecision(normalizePolicy(null), product(0, true)).allowed).toBe(false);
  });

  it("without corporate authorization accepts only fictitious products, for tests", () => {
    const policy: AiPolicy = { ...defaultPolicy(), provider: "lovable" };
    expect(aiDecision(policy, product(1, true)).allowed).toBe(true);
    expect(aiDecision(policy, product(0, false)).allowed).toBe(false);
    expect(aiDecision(policy, product(2, true)).allowed).toBe(false);
  });

  it("C0 is allowed, C1 only when released, C2 only with a specific exception for the product", () => {
    expect(aiDecision(authorized(), product(0)).allowed).toBe(true);
    expect(aiDecision(authorized(), product(1)).allowed).toBe(false);
    expect(aiDecision(authorized({ levels: { 0: true, 1: true, 2: false } }), product(1)).allowed).toBe(true);
    const c2 = authorized({ levels: { 0: true, 1: true, 2: true } });
    expect(aiDecision(c2, product(2)).allowed).toBe(false);
    expect(aiDecision({ ...c2, products: { p: true } }, product(2)).allowed).toBe(true);
  });

  it("C3 and C4 are blocked whatever the settings say", () => {
    const open = normalizePolicy({ authorized: true, provider: "lovable", levels: { "0": true, "1": true, "2": true, "3": true, "4": true }, products: { p: true } });
    expect(aiDecision(open, product(3, true)).allowed).toBe(false);
    expect(aiDecision(open, product(4)).allowed).toBe(false);
  });

  it("respects the per-product switch, the daily limit and revocation", () => {
    expect(aiDecision(authorized({ products: { p: false } }), product(0)).allowed).toBe(false);
    expect(aiDecision(authorized({ dailyLimit: 3 }), product(0), 3).allowed).toBe(false);
    expect(aiDecision(revokedPolicy(authorized({ levels: { 0: true, 1: true, 2: true } })), product(0, true)).allowed).toBe(false);
  });
});

describe("sanitization before sending", () => {
  it("removes personal data, client and contract identification, credentials and financial figures", () => {
    const { text, removed } = sanitizeForAi(
      "Ana Ribeiro (ana@empresa.com.br, (11) 98888-7777) fechou o contrato nº 2026/041 com CNPJ 12.345.678/0001-90 por R$ 48.000,00, margem de 32,5%. senha: abc123 https://intranet.local/x",
      ["Ana Ribeiro"],
    );
    for (const secret of ["Ana Ribeiro", "ana@empresa", "98888", "2026/041", "12.345.678", "48.000", "32,5", "abc123", "intranet"]) expect(text).not.toContain(secret);
    expect(removed).toBeGreaterThanOrEqual(8);
  });

  it("keeps ordinary product description untouched", () => {
    const input = "Reduz a carga tributária de transportadoras com monitoramento contínuo.";
    expect(sanitizeForAi(input)).toEqual({ text: input, removed: 0 });
  });

  it("sends only authorized fields and never the revenue model", () => {
    const policy = normalizePolicy({ fields: ["estrategia.dores", "comercial.receita"] });
    const result = prepareForAi(policy, [
      { key: "estrategia.dores", label: "Dores", text: "Custo de R$ 10 mil por mês" },
      { key: "comercial.receita", label: "Modelo de receita", text: "Mensalidade" },
      { key: "estrategia.icp", label: "ICP", text: "Transportadoras" },
    ]);
    expect(result.sent.map((item) => item.key)).toEqual(["estrategia.dores"]);
    expect(result.sent[0]?.text).not.toContain("10 mil");
    expect(result.withheld).toEqual(["Modelo de receita", "ICP"]);
  });
});
