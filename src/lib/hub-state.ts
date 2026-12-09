import type { Json } from "@/integrations/supabase/types";
import { CATEGORY_LABELS, HEALTH_LABELS, PRIORITY_LABELS, STAGE_LABELS } from "@/lib/domain";

/**
 * The hub screens work on one in-memory document. The database keeps it in pieces:
 * the product header in `products`, the rest of each product in `product_data` slices,
 * and what belongs to nobody in particular in `hub_shared`.
 * These two functions are the only place that knows both shapes.
 */
export type JsonObject = { [key: string]: Json | undefined };
/** What a database row holds: always an object or a list, never a bare null. */
export type StoredJson = NonNullable<Json>;

/** Lists whose items point at their product through `pid`. */
const PID_LISTS = ["acts", "risks", "decs", "stake", "docs", "reports", "history"] as const;
/** Lists whose items belong to the product in `from`. */
const FROM_LISTS = ["links", "opps"] as const;
export const PRODUCT_SLICES = ["core", ...PID_LISTS, ...FROM_LISTS] as const;
export type ProductSlice = (typeof PRODUCT_SLICES)[number];
export const SHARED_KEYS = ["team", "settings", "history", "opps", "intel"] as const;
export type SharedKey = (typeof SHARED_KEYS)[number];

const HISTORY_LIMIT = 400;
const DEFAULT_COLOR = "#52525b";
/** Product fields that live in `products` columns and therefore never in the `core` slice. */
const HEADER_KEYS = new Set(["id", "name", "short", "category", "stage", "health", "priority", "launch", "owner", "sponsor", "demo"]);

export interface ProductHeaderRow {
  id: string;
  name: string;
  short_name: string | null;
  category: string;
  lifecycle_stage: string;
  health: string;
  priority: string;
  launch_date: string | null;
  owner_display: string | null;
  sponsor_display: string | null;
  is_demo: boolean;
  updated_at: string;
  business_unit_name: string | null;
}
export type ProductColumns = Omit<ProductHeaderRow, "id" | "updated_at" | "business_unit_name">;

export interface SliceRow {
  product_id: string;
  slice: string;
  data: Json;
}
export interface SharedRow {
  key: string;
  data: Json;
}
export interface ProductSplit {
  columns: ProductColumns;
  slices: Record<ProductSlice, StoredJson>;
}
export interface HubSplit {
  products: Record<string, ProductSplit>;
  shared: Record<SharedKey, StoredJson>;
}
/** Links to products the person cannot see: kept out of the screen, put back on save. */
export type HiddenLinks = Record<string, JsonObject[]>;

function isObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function objects(value: Json | undefined): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}
function text(value: Json | undefined): string {
  return typeof value === "string" ? value : "";
}
function keyOf(labels: Record<string, string>, label: Json | undefined, fallback: string): string {
  return Object.entries(labels).find(([, candidate]) => candidate === label)?.[0] ?? fallback;
}
function withoutDerived(item: JsonObject): JsonObject {
  const kept: JsonObject = {};
  for (const [key, value] of Object.entries(item)) if (!key.startsWith("_")) kept[key] = value;
  return kept;
}
function byNewest(a: JsonObject, b: JsonObject): number {
  return text(b["at"]).localeCompare(text(a["at"]));
}

export function mergeState(input: {
  rows: ProductHeaderRow[];
  slices: SliceRow[];
  shared: SharedRow[];
  userName: string;
}): { state: JsonObject; hiddenLinks: HiddenLinks } {
  const visible = new Set(input.rows.map((row) => row.id));
  const sliceOf = (productId: string, slice: ProductSlice): Json | undefined =>
    input.slices.find((row) => row.product_id === productId && row.slice === slice)?.data;
  const sharedOf = (key: SharedKey): Json | undefined => input.shared.find((row) => row.key === key)?.data;

  const products = input.rows.map((row): JsonObject => {
    const stored = sliceOf(row.id, "core");
    const core = isObject(stored) ? stored : {};
    return {
      color: DEFAULT_COLOR,
      bu: row.business_unit_name ?? "",
      updatedAt: row.updated_at,
      ...core,
      id: row.id,
      name: row.name,
      short: row.short_name ?? "",
      category: CATEGORY_LABELS[row.category as keyof typeof CATEGORY_LABELS] ?? row.category,
      stage: STAGE_LABELS[row.lifecycle_stage as keyof typeof STAGE_LABELS] ?? row.lifecycle_stage,
      health: HEALTH_LABELS[row.health as keyof typeof HEALTH_LABELS] ?? row.health,
      priority: PRIORITY_LABELS[row.priority as keyof typeof PRIORITY_LABELS] ?? row.priority,
      launch: row.launch_date ?? "",
      owner: row.owner_display ?? "",
      sponsor: row.sponsor_display ?? "",
      demo: row.is_demo,
    };
  });

  const state: JsonObject = { v: 1, products };
  for (const list of PID_LISTS) {
    state[list] = input.rows.flatMap((row) => objects(sliceOf(row.id, list)).map((item) => ({ ...item, pid: row.id })));
  }
  const hiddenLinks: HiddenLinks = {};
  state["links"] = input.rows.flatMap((row) =>
    objects(sliceOf(row.id, "links")).flatMap((link) => {
      const item: JsonObject = { ...link, from: row.id };
      if (visible.has(text(item["to"]))) return [item];
      (hiddenLinks[row.id] ??= []).push(item);
      return [];
    }),
  );
  state["opps"] = [
    ...input.rows.flatMap((row) => objects(sliceOf(row.id, "opps")).map((item) => ({ ...item, from: row.id }))),
    ...objects(sharedOf("opps")),
  ];
  state["history"] = [...objects(state["history"]), ...objects(sharedOf("history"))].sort(byNewest);

  const settings = sharedOf("settings");
  state["settings"] = { company: "", ...(isObject(settings) ? settings : {}), user: input.userName };
  state["team"] = objects(sharedOf("team"));
  const intel = sharedOf("intel");
  if (isObject(intel)) state["intel"] = intel;
  return { state, hiddenLinks };
}

export function splitState(state: JsonObject, hiddenLinks: HiddenLinks): HubSplit {
  const products: Record<string, ProductSplit> = {};
  const all = objects(state["products"]);

  for (const product of all) {
    const id = text(product["id"]);
    if (!id) continue;
    const core: JsonObject = {};
    for (const [key, value] of Object.entries(product)) if (!HEADER_KEYS.has(key)) core[key] = value;
    // The screens cache computed scores on each readiness dimension while drawing; those are not content.
    if (Array.isArray(core["readiness"])) core["readiness"] = objects(core["readiness"]).map(withoutDerived);

    const slices = { core } as Record<ProductSlice, StoredJson>;
    for (const list of PID_LISTS) slices[list] = objects(state[list]).filter((item) => item["pid"] === id);
    slices.history = objects(slices.history).slice(0, HISTORY_LIMIT);
    slices.links = [...objects(state["links"]).filter((item) => item["from"] === id), ...(hiddenLinks[id] ?? [])];
    slices.opps = objects(state["opps"]).filter((item) => item["from"] === id);

    products[id] = {
      columns: {
        name: (text(product["name"]).trim() || "Produto sem nome").slice(0, 160),
        short_name: text(product["short"]).trim().slice(0, 40) || null,
        category: keyOf(CATEGORY_LABELS, product["category"], "servico_profissional"),
        lifecycle_stage: keyOf(STAGE_LABELS, product["stage"], "estruturacao"),
        health: keyOf(HEALTH_LABELS, product["health"], "saudavel"),
        priority: keyOf(PRIORITY_LABELS, product["priority"], "media"),
        launch_date: /^\d{4}-\d{2}-\d{2}$/.test(text(product["launch"])) ? text(product["launch"]) : null,
        owner_display: text(product["owner"]) || null,
        sponsor_display: text(product["sponsor"]) || null,
        is_demo: product["demo"] === true,
      },
      slices,
    };
  }

  const settings: JsonObject = {};
  if (isObject(state["settings"])) {
    for (const [key, value] of Object.entries(state["settings"])) if (key !== "user") settings[key] = value;
  }
  return {
    products,
    shared: {
      team: objects(state["team"]),
      settings,
      // Only what was written about the portfolio as a whole. Items of a product never move here,
      // not even when the product is deleted: shared data is readable by every active person.
      history: objects(state["history"]).filter((item) => !text(item["pid"])).slice(0, HISTORY_LIMIT),
      opps: objects(state["opps"]).filter((item) => !text(item["from"])),
      // Weights and switches of the recommendation rules; empty until someone changes the defaults.
      intel: isObject(state["intel"]) ? state["intel"] : {},
    },
  };
}

/** True when a slice holds nothing worth a row of its own. */
export function isEmptySlice(value: Json | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (Array.isArray(value)) return value.length === 0;
  return isObject(value) && Object.keys(value).length === 0;
}
