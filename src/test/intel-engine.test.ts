import { describe, expect, it } from "vitest";
import type { JsonObject } from "@/lib/hub-state";
import {
  analyze, buildProfile, defaultSettings, estimatePotential, normalizeSettings, planSync, potentialSummary, recKey, type Generated, type StoredRec,
} from "@/lib/intel-engine";

const TODAY = "2026-12-09";
const product = (id: string, name: string, extra: JsonObject = {}): JsonObject => ({
  id, name, short: name, bu: "Gestão Tributária", category: "Serviço profissional", stage: "Estruturação", priority: "Média", sheets: {}, audience: [], ...extra,
});
const stateOf = (products: JsonObject[], extra: JsonObject = {}): JsonObject => ({ products, links: [], opps: [], risks: [], docs: [], ...extra });
const cell = (v: string): JsonObject => ({ v, st: "Definido", owner: "", rev: "" });

describe("potential by validation status", () => {
  it("never adds hypotheses, validated and discarded into one number", () => {
    const summary = potentialSummary([
      { status: "Hipótese", potential: 100 }, { status: "Em validação", potential: 200 }, { status: "Validada", potential: 400 },
      { status: "Descartada", potential: 900 }, { status: "Hipótese", potential: null }, { status: "Validada", potential: 50, projected: 30, realized: 10 },
    ]);
    expect(summary).toMatchObject({ identified: 100, validating: 200, validated: 450, projected: 30, realized: 10, noEstimate: 1, discarded: 1, active: 5 });
  });

  it("estimates only when every premise is given: clients × adoption × annual revenue per client", () => {
    expect(estimatePotential({ clients: 200, adoptionPct: 10, annualPerClient: 12000 })).toBe(240000);
    expect(estimatePotential({ clients: 200, adoptionPct: null, annualPerClient: 12000 })).toBeNull();
    expect(estimatePotential({ clients: 0, adoptionPct: 10, annualPerClient: 12000 })).toBeNull();
  });
});

describe("product profile", () => {
  it("reports what is missing instead of filling it", () => {
    const profile = buildProfile(product("a", "Equiparação Lucro presumido"), TODAY);
    expect(profile.readiness.percent).toBe(0);
    expect(profile.readiness.items.filter((item) => !item.ok)).toHaveLength(10);
    expect(profile.revenue).toMatchObject({ value: "Pontual", inferred: true });
  });

  it("treats a chosen revenue model as a fact and flags a name that says otherwise", () => {
    const profile = buildProfile(product("a", "Assessoria mensal", { revenue: "Projeto" }), TODAY);
    expect(profile.revenue).toMatchObject({ value: "Pontual", inferred: false });
    expect(profile.readiness.conflicts).toHaveLength(1);
  });
});

describe("rule engine", () => {
  const portfolio = stateOf([
    product("d", "Diagnóstico e Planejamento Tributário"), product("c", "Compliance Tributário - CBS e IBS"),
    product("sp", "Habilitação saldo credor de ICMS - SP - ECREDAC"), product("sc", "Habilitação saldo credor de ICMS - SC"),
  ]);

  it("suggests a one-off service followed by a recurring one, as a low-confidence hypothesis", () => {
    const { generated } = analyze(portfolio, defaultSettings(), TODAY);
    const rec = generated.find((item) => item.key === recKey("recorrencia", "d", "c"));
    expect(rec).toBeDefined();
    expect(rec?.confidence).toBeLessThan(40);
    expect(rec?.coverage).toBeLessThan(100);
    const criteria = rec?.payload["criteria"] as { key: string; value: number | null }[];
    expect(criteria.find((item) => item.key === "publicos")?.value).toBeNull();
    expect(generated.some((item) => item.kind === "recorrencia" && item.productId === "c")).toBe(false);
  });

  it("flags near-identical names once per pair and without a score", () => {
    const { generated } = analyze(portfolio, defaultSettings(), TODAY);
    const overlaps = generated.filter((item) => item.kind === "sobreposicao");
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0]?.score).toBeNull();
    expect(recKey("sobreposicao", "sp", "sc")).toBe(recKey("sobreposicao", "sc", "sp"));
  });

  it("needs registered audiences before suggesting cross-sell", () => {
    expect(analyze(portfolio, defaultSettings(), TODAY).generated.some((item) => item.kind === "cross_sell")).toBe(false);
    const sheets = (dores: string, bfin: string): JsonObject => ({ estrategia: { dores: cell(dores), bfin: cell(bfin) } });
    const rich = stateOf([
      product("a", "Produto A", { audience: ["Transportadoras"], sheets: sheets("carga tributária elevada no frete", "redução de custos tributários") }),
      product("b", "Produto B", { audience: ["Transportadoras"], sheets: sheets("risco de autuação fiscal no frete", "conformidade tributária contínua do frete") }),
    ]);
    const rec = analyze(rich, defaultSettings(), TODAY).generated.find((item) => item.kind === "cross_sell" && item.productId === "a");
    expect(rec).toBeDefined();
    expect((rec?.payload["evidence"] as { nature: string }[]).some((item) => item.nature === "fato")).toBe(true);
  });

  it("leaves out what is already registered by hand and what the settings switch off", () => {
    const withOpp = stateOf(portfolio["products"] as JsonObject[], { opps: [{ id: "o", from: "d", to: "c", kind: "Recorrência", status: "Hipótese" }] });
    const result = analyze(withOpp, defaultSettings(), TODAY);
    expect(result.generated.some((item) => item.key === recKey("recorrencia", "d", "c"))).toBe(false);
    expect(result.alreadyRegistered).toBe(1);
    const settings = normalizeSettings({ kinds: { sobreposicao: false } });
    expect(analyze(portfolio, settings, TODAY).generated.some((item) => item.kind === "sobreposicao")).toBe(false);
  });

  it("limits the result to the products asked for", () => {
    const { generated } = analyze(portfolio, defaultSettings(), TODAY, new Set(["sp"]));
    expect(generated.length).toBeGreaterThan(0);
    expect(generated.every((item) => item.productId === "sp" || item.relatedId === "sp")).toBe(true);
  });
});

describe("syncing with stored recommendations", () => {
  const rec = (key: string, fingerprint: string, score: number | null = 60): Generated => ({
    key, kind: "recorrencia", productId: "a", relatedId: "b", title: key, score, confidence: 20, coverage: 30, fingerprint, payload: {},
  });
  const stored = (key: string, status: StoredRec["status"], fingerprint: string): StoredRec => ({
    id: `id-${key}`, dedupe_key: key, status, fingerprint, score: 60, source: "regras", product_id: "a", related_product_id: "b",
  });
  const visible = new Set(["a", "b"]);

  it("does not bring a discarded recommendation back while nothing changed", () => {
    const plan = planSync([stored("k", "descartada", "f1")], [rec("k", "f1")], null, visible);
    expect(plan).toMatchObject({ insert: [], update: [], keptDiscarded: 1 });
  });

  it("reopens a discarded recommendation when the information behind it changed", () => {
    const plan = planSync([stored("k", "descartada", "f1")], [rec("k", "f2")], null, visible);
    expect(plan.update).toHaveLength(1);
    expect(plan.update[0]?.status).toBe("nova");
  });

  it("never duplicates, keeps human decisions and marks what no longer holds as outdated", () => {
    const plan = planSync(
      [stored("same", "em_avaliacao", "f1"), stored("gone", "nova", "f1"), stored("done", "convertida", "f1"), stored("approved", "aprovada_investigacao", "f1")],
      [rec("same", "f1"), rec("new", "f1")], null, visible,
    );
    expect(plan.insert.map((item) => item.key)).toEqual(["new"]);
    expect(plan.unchanged).toBe(1);
    expect(plan.stale).toEqual(["id-gone"]);
  });

  it("outside the analysed products, only recommendations of removed products become outdated", () => {
    const other: StoredRec = { ...stored("x", "nova", "f1"), product_id: "c", related_product_id: "d" };
    expect(planSync([other], [], new Set(["a"]), new Set(["a", "b", "c", "d"])).stale).toEqual([]);
    expect(planSync([other], [], new Set(["a"]), new Set(["a", "b", "c"])).stale).toEqual(["id-x"]);
  });
});
