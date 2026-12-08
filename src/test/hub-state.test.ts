import { describe, expect, it } from "vitest";
import { mergeState, splitState, type ProductHeaderRow, type SliceRow } from "@/lib/hub-state";

const row = (id: string, name: string): ProductHeaderRow => ({
  id, name, short_name: null, category: "consultoria", lifecycle_stage: "discovery", health: "atencao", priority: "alta",
  launch_date: "2027-03-02", owner_display: "Ana", sponsor_display: null, is_demo: true,
  updated_at: "2026-12-01T10:00:00Z", business_unit_name: "Consultoria",
});

describe("hub state", () => {
  it("shows database values with the labels the screens use", () => {
    const { state } = mergeState({ rows: [row("a", "Produto A")], slices: [], shared: [], userName: "Dani" });
    expect(state["products"]).toMatchObject([{ id: "a", category: "Consultoria", stage: "Discovery", health: "Atenção", priority: "Alta", launch: "2027-03-02", demo: true }]);
    expect(state["settings"]).toMatchObject({ user: "Dani" });
  });

  it("stores each item under its own product and never under another", () => {
    const { state, hiddenLinks } = mergeState({ rows: [row("a", "A"), row("b", "B")], slices: [], shared: [], userName: "Dani" });
    state["acts"] = [{ id: "1", pid: "a", name: "x" }, { id: "2", pid: "b", name: "y" }, { id: "3", pid: "gone", name: "z" }];
    state["history"] = [{ at: "2026-12-02", pid: "a", text: "do produto" }, { at: "2026-12-01", pid: null, text: "geral" }];
    const split = splitState(state, hiddenLinks);
    expect(split.products["a"]?.slices.acts).toEqual([{ id: "1", pid: "a", name: "x" }]);
    expect(split.products["b"]?.slices.acts).toEqual([{ id: "2", pid: "b", name: "y" }]);
    expect(split.products["a"]?.slices.history).toHaveLength(1);
    expect(split.shared.history).toEqual([{ at: "2026-12-01", pid: null, text: "geral" }]);
  });

  it("never moves what belonged to a deleted product into the shared data", () => {
    const { state, hiddenLinks } = mergeState({ rows: [row("a", "A")], slices: [], shared: [], userName: "Dani" });
    state["history"] = [{ at: "2026-12-02", pid: "deleted", text: "restrito" }, { at: "2026-12-01", pid: null, text: "geral" }];
    state["opps"] = [{ id: "o", from: "deleted", opp: "restrita" }];
    const split = splitState(state, hiddenLinks);
    expect(split.shared.history).toEqual([{ at: "2026-12-01", pid: null, text: "geral" }]);
    expect(split.shared.opps).toEqual([]);
  });

  it("does not treat scores computed while drawing as a change to the product", () => {
    const slices: SliceRow[] = [{ product_id: "a", slice: "core", data: { readiness: [{ id: "d1", items: [] }] } }];
    const { state, hiddenLinks } = mergeState({ rows: [row("a", "A")], slices, shared: [], userName: "Dani" });
    const before = JSON.stringify(splitState(state, hiddenLinks).products["a"]?.slices.core);
    const product = (state["products"] as { readiness: Record<string, unknown>[] }[])[0];
    Object.assign(product?.readiness[0] ?? {}, { _score: 40, _n: 3 });
    expect(JSON.stringify(splitState(state, hiddenLinks).products["a"]?.slices.core)).toBe(before);
  });

  it("keeps an opportunity that belongs to no product with the shared data", () => {
    const { state, hiddenLinks } = mergeState({ rows: [row("a", "A")], slices: [], shared: [{ key: "opps", data: [{ id: "o1", from: null, opp: "Lacuna" }] }], userName: "Dani" });
    state["opps"] = [...(state["opps"] as []), { id: "o2", from: "a", opp: "Cross-sell" }];
    const split = splitState(state, hiddenLinks);
    expect(split.shared.opps).toEqual([{ id: "o1", from: null, opp: "Lacuna" }]);
    expect(split.products["a"]?.slices.opps).toEqual([{ id: "o2", from: "a", opp: "Cross-sell" }]);
  });

  it("keeps header fields out of the product content and the person's name out of shared settings", () => {
    const { state, hiddenLinks } = mergeState({ rows: [row("a", "A")], slices: [], shared: [], userName: "Dani" });
    const split = splitState(state, hiddenLinks);
    expect(split.products["a"]?.columns).toMatchObject({ name: "A", category: "consultoria", lifecycle_stage: "discovery", health: "atencao", priority: "alta", is_demo: true });
    expect(split.products["a"]?.slices.core).not.toHaveProperty("name");
    expect(split.products["a"]?.slices.core).toHaveProperty("bu", "Consultoria");
    expect(split.shared.settings).not.toHaveProperty("user");
  });

  it("hides a link to a product the person cannot see and puts it back on save", () => {
    const slices: SliceRow[] = [{ product_id: "a", slice: "links", data: [{ id: "l1", to: "b" }, { id: "l2", to: "secret" }] }];
    const { state, hiddenLinks } = mergeState({ rows: [row("a", "A"), row("b", "B")], slices, shared: [], userName: "Dani" });
    expect(state["links"]).toEqual([{ id: "l1", to: "b", from: "a" }]);
    const split = splitState(state, hiddenLinks);
    expect(split.products["a"]?.slices.links).toEqual([{ id: "l1", to: "b", from: "a" }, { id: "l2", to: "secret", from: "a" }]);
  });

  it("is unchanged by a load followed by a save", () => {
    const slices: SliceRow[] = [
      { product_id: "a", slice: "core", data: { color: "#111111", bu: "Jurídico", updatedAt: "2026-12-05T00:00:00Z", kpis: [] } },
      { product_id: "a", slice: "risks", data: [{ id: "r1", pid: "a", title: "Risco" }] },
    ];
    const first = mergeState({ rows: [row("a", "A")], slices, shared: [{ key: "team", data: [{ id: "t", name: "Ana" }] }], userName: "Dani" });
    const split = splitState(first.state, first.hiddenLinks);
    expect(split.products["a"]?.slices.core).toEqual(slices[0]?.data);
    expect(split.products["a"]?.slices.risks).toEqual(slices[1]?.data);
    expect(split.shared.team).toEqual([{ id: "t", name: "Ana" }]);
  });
});
