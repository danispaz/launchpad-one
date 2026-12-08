import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABELS } from "@/lib/domain";
import { hasAnyRole, type Me } from "@/lib/me";
import {
  isEmptySlice, mergeState, PRODUCT_SLICES, SHARED_KEYS, splitState,
  type HiddenLinks, type HubSplit, type JsonObject, type ProductColumns, type StoredJson,
} from "@/lib/hub-state";

export interface HubPerms {
  /** Asked to the database per product, so the screen matches the rule that judges the save. */
  editable: Record<string, boolean>;
  canCreate: boolean;
  isSuperadmin: boolean;
  roleLabel: string;
}
export interface HubSnapshot {
  state: JsonObject;
  perms: HubPerms;
  hiddenLinks: HiddenLinks;
}
export type SaveStatus = { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

const DENIED = "Você não tem permissão para alterar isso. As mudanças não foram salvas.";
const FAILED = "Não foi possível salvar. Verifique a conexão e tente de novo.";
const SAVE_DELAY_MS = 700;

/** Row-level rules already limit every read here to what the person may see. */
export async function loadHub(me: Me): Promise<HubSnapshot> {
  const [products, slices, shared] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, short_name, category, lifecycle_stage, health, priority, launch_date, owner_display, sponsor_display, is_demo, updated_at, business_units(name)")
      .is("deleted_at", null)
      .order("created_at")
      .order("name"),
    supabase.from("product_data").select("product_id, slice, data"),
    supabase.from("hub_shared").select("key, data"),
  ]);
  if (products.error) throw new Error(products.error.message);
  if (slices.error) throw new Error(slices.error.message);
  if (shared.error) throw new Error(shared.error.message);

  const checks = await Promise.all(
    products.data.map(async (row) => {
      const { data, error } = await supabase.rpc("can_edit_product", { _product_id: row.id });
      if (error) throw new Error(error.message);
      return [row.id, data === true] as const;
    }),
  );

  const { state, hiddenLinks } = mergeState({
    rows: products.data.map(({ business_units, ...row }) => ({ ...row, business_unit_name: business_units?.name ?? null })),
    slices: slices.data,
    shared: shared.data,
    userName: me.nome,
  });
  return {
    state,
    hiddenLinks,
    perms: {
      editable: Object.fromEntries(checks),
      canCreate: hasAnyRole(me, "gestao_produto", "diretoria"),
      isSuperadmin: hasAnyRole(me, "superadmin"),
      roleLabel: me.roles.map((role) => ROLE_LABELS[role]).join(", "),
    },
  };
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Writes only what changed since the last known database state, one save at a time.
 * The database decides every write; a refusal is reported and never retried.
 */
export function createHubSaver(options: { userId: string; onStatus: (status: SaveStatus) => void }) {
  let saved: HubSplit | null = null;
  let hidden: HiddenLinks = {};
  let pending: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;

  async function persist(next: HubSplit, base: HubSplit): Promise<{ denied: boolean; failed: boolean }> {
    const result = { denied: false, failed: false };
    const note = (code: string | undefined) => {
      if (code === "42501") result.denied = true;
      else result.failed = true;
    };

    for (const [id, product] of Object.entries(next.products)) {
      let known = base.products[id];
      if (!known) {
        // No .select() here: the creator becomes a member only after the row exists.
        const { error } = await supabase.from("products").insert({ id, ...product.columns, created_by: options.userId });
        if (error) {
          note(error.code);
          continue;
        }
        known = { columns: product.columns, slices: {} as HubSplit["products"][string]["slices"] };
        base.products[id] = known;
      } else if (!same(known.columns, product.columns)) {
        const columns: ProductColumns = product.columns;
        const { data, error } = await supabase.from("products").update(columns).eq("id", id).select("id");
        if (error) note(error.code);
        else if (data.length === 0) result.denied = true;
        else known.columns = columns;
      }

      const current = known;
      const rows = PRODUCT_SLICES.filter((slice) => {
        const before = current.slices[slice];
        const after = product.slices[slice];
        if (before === undefined && isEmptySlice(after)) return false;
        return !same(before, after);
      }).map((slice) => ({ product_id: id, slice, data: product.slices[slice] }));
      if (rows.length === 0) continue;
      const { error } = await supabase.from("product_data").upsert(rows, { onConflict: "product_id,slice" });
      if (error) note(error.code);
      else for (const row of rows) current.slices[row.slice] = row.data;
    }

    for (const id of Object.keys(base.products)) {
      if (next.products[id]) continue;
      const { data, error } = await supabase.from("products").update({ deleted_at: new Date().toISOString() }).eq("id", id).select("id");
      if (error) note(error.code);
      else if (data.length === 0) result.denied = true;
      else delete base.products[id];
    }

    const shared = SHARED_KEYS.filter((key) => {
      const before: StoredJson | undefined = base.shared[key];
      const after = next.shared[key];
      if (before === undefined && isEmptySlice(after)) return false;
      return !same(before, after);
    }).map((key) => ({ key, data: next.shared[key] }));
    if (shared.length > 0) {
      const { error } = await supabase.from("hub_shared").upsert(shared, { onConflict: "key" });
      if (error) note(error.code);
      else for (const row of shared) base.shared[row.key] = row.data;
    }
    return result;
  }

  /** After a refusal or failure nothing more is written until the screens load again and set a new baseline. */
  function stop(message: string) {
    clearTimeout(timer);
    pending = null;
    saved = null;
    options.onStatus({ kind: "error", message });
  }

  async function run(): Promise<void> {
    while (pending !== null && saved) {
      const json = pending;
      pending = null;
      const base = saved;
      options.onStatus({ kind: "saving" });
      try {
        const outcome = await persist(splitState(JSON.parse(json) as JsonObject, hidden), base);
        if (outcome.denied) stop(DENIED);
        else if (outcome.failed) stop(FAILED);
        else options.onStatus({ kind: "saved" });
      } catch {
        stop(FAILED);
      }
    }
  }

  function start(): Promise<void> {
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    setHidden(next: HiddenLinks) {
      hidden = next;
    },
    /** What the screen holds right after loading: taken as the database state, nothing is written. */
    baseline(stateJson: string) {
      clearTimeout(timer);
      pending = null;
      saved = splitState(JSON.parse(stateJson) as JsonObject, hidden);
    },
    queue(stateJson: string) {
      if (!saved) return;
      pending = stateJson;
      clearTimeout(timer);
      timer = setTimeout(() => void start(), SAVE_DELAY_MS);
    },
    async flush() {
      clearTimeout(timer);
      await start();
      if (pending !== null) await start();
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}
