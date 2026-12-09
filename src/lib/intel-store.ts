import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { JsonObject } from "@/lib/hub-state";
import {
  analyze, buildProfiles, ENGINE_VERSION, estimatePotential, KIND_LABELS, LINK_TYPE_OF, normalizeSettings, OPP_KIND_OF, planSync,
  potentialSummary, REC_STATUS_LABELS, type Generated, type RecKind, type RecStatus, type StoredRec,
} from "@/lib/intel-engine";

/**
 * Database side of the portfolio intelligence. Runs in the signed-in person's session:
 * row-level rules decide which recommendations they read (access to both products) and write (editor of the origin product).
 */
const REC_COLUMNS = "id, dedupe_key, kind, product_id, related_product_id, title, score, confidence, coverage, payload, fingerprint, source, status, decided_at, decision_reason, decision_note, history, created_at, updated_at";
const DENIED = "42501";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}
function isObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function list(value: Json | undefined): Json[] {
  return Array.isArray(value) ? value : [];
}
function productIds(state: JsonObject): string[] {
  return list(state["products"]).flatMap((product) => (isObject(product) && typeof product["id"] === "string" ? [product["id"]] : []));
}

export async function intelOverview(): Promise<JsonObject> {
  const [recs, queue, runs] = await Promise.all([
    supabase.from("intelligence_recommendations").select(REC_COLUMNS).order("score", { ascending: false, nullsFirst: false }).order("created_at"),
    supabase.from("intelligence_queue").select("product_id, reason, queued_at, attempts, last_error"),
    supabase.from("intelligence_runs").select("id, scope, product_id, trigger_kind, status, summary, error, engine_version, rules_version, created_at, finished_at").order("created_at", { ascending: false }).limit(30),
  ]);
  if (recs.error) throw new Error(recs.error.message);
  if (queue.error) throw new Error(queue.error.message);
  if (runs.error) throw new Error(runs.error.message);
  return {
    recs: recs.data.map((rec) => ({
      ...rec,
      kindLabel: KIND_LABELS[rec.kind as RecKind] ?? rec.kind,
      oppKind: OPP_KIND_OF[rec.kind as RecKind] ?? rec.kind,
      linkType: LINK_TYPE_OF[rec.kind as RecKind] ?? "",
      statusLabel: REC_STATUS_LABELS[rec.status as RecStatus] ?? rec.status,
    })),
    queue: queue.data,
    runs: runs.data,
  };
}

function toRow(rec: Generated, runId: string, rulesVersion: number, editable: Record<string, boolean>) {
  // A relation without direction is stored under the product the person may edit.
  const swap = rec.relatedId !== null && rec.payload["direction"] === "bidirecional" && editable[rec.productId] !== true && editable[rec.relatedId] === true;
  return {
    dedupe_key: rec.key, kind: rec.kind, product_id: swap && rec.relatedId ? rec.relatedId : rec.productId,
    related_product_id: swap ? rec.productId : rec.relatedId, title: rec.title, score: rec.score, confidence: rec.confidence, coverage: rec.coverage,
    payload: rec.payload, fingerprint: rec.fingerprint, source: "regras", engine_version: ENGINE_VERSION, rules_version: rulesVersion, run_id: runId,
  };
}

export interface AnalysisRequest {
  state: JsonObject;
  editable: Record<string, boolean>;
  productIds: string[] | null;
  trigger: "manual" | "automatico";
  userName: string;
}

export async function runAnalysis(request: AnalysisRequest): Promise<JsonObject> {
  const settings = normalizeSettings(request.state["intel"]);
  if (!settings.enabled) return { status: "desativada" };
  const scope = request.productIds ? new Set(request.productIds) : null;
  const single = request.productIds?.length === 1 ? (request.productIds[0] ?? null) : null;
  const run = await supabase.from("intelligence_runs")
    .insert({ scope: scope ? "produto" : "portfolio", product_id: single, trigger_kind: request.trigger, engine_version: ENGINE_VERSION, rules_version: settings.version })
    .select("id").single();
  if (run.error) throw new Error(run.error.message);
  const runId = run.data.id;
  const finish = async (status: string, summary: JsonObject, error: string | null) => {
    await supabase.from("intelligence_runs").update({ status, summary, error, finished_at: new Date().toISOString() }).eq("id", runId);
  };

  try {
    const visible = new Set(productIds(request.state));
    const result = analyze(request.state, settings, today(), scope);
    const stored = await supabase.from("intelligence_recommendations").select("id, dedupe_key, status, fingerprint, score, source, product_id, related_product_id, history");
    if (stored.error) throw new Error(stored.error.message);
    const histories = new Map(stored.data.map((rec) => [rec.id, list(rec.history)]));
    const plan = planSync(stored.data as StoredRec[], result.generated, scope, visible);
    const stamp = new Date().toISOString();
    let noPermission = 0;
    let failed = 0;
    const note = (code: string | undefined) => (code === DENIED ? noPermission++ : failed++);

    for (const rec of plan.insert) {
      const row = toRow(rec, runId, settings.version, request.editable);
      const { error } = await supabase.from("intelligence_recommendations").insert({
        ...row, history: [{ at: stamp, by: "Motor de regras", text: "Recomendação identificada." }],
      });
      if (error) note(error.code);
    }
    for (const change of plan.update) {
      const row = toRow(change.rec, runId, settings.version, request.editable);
      const { data, error } = await supabase.from("intelligence_recommendations").update({
        title: row.title, score: row.score, confidence: row.confidence, coverage: row.coverage, payload: row.payload, fingerprint: row.fingerprint,
        engine_version: row.engine_version, rules_version: row.rules_version, run_id: runId, status: change.status,
        history: [...(histories.get(change.id) ?? []), { at: stamp, by: "Motor de regras", text: change.note }],
      }).eq("id", change.id).select("id");
      if (error) note(error.code);
      else if (data.length === 0) noPermission++;
    }
    for (const id of plan.stale) {
      const { data, error } = await supabase.from("intelligence_recommendations").update({
        status: "desatualizada", run_id: runId,
        history: [...(histories.get(id) ?? []), { at: stamp, by: "Motor de regras", text: "As informações que sustentavam a recomendação mudaram ou um produto foi removido." }],
      }).eq("id", id).select("id");
      if (error) note(error.code);
      else if (data.length === 0) noPermission++;
    }

    const done = scope ? [...scope] : [...visible];
    if (failed === 0 && done.length > 0) await supabase.from("intelligence_queue").delete().in("product_id", done);

    const readiness = result.profiles.length ? Math.round(result.profiles.reduce((sum, profile) => sum + profile.readiness.percent, 0) / result.profiles.length) : 0;
    const notes = [...result.notes];
    if (noPermission > 0) notes.push(`${noPermission} recomendação(ões) não gravada(s): você não edita o produto de origem.`);
    if (failed > 0) notes.push(`${failed} gravação(ões) falharam; os produtos continuam na fila.`);
    const status = failed > 0 && failed >= plan.insert.length + plan.update.length + plan.stale.length ? "falha"
      : result.generated.length === 0 && readiness < 40 ? "aguardando_informacoes"
      : failed > 0 || noPermission > 0 || readiness < 40 ? "concluida_com_ressalvas" : "concluida";
    const summary: JsonObject = {
      products: scope ? scope.size : result.profiles.length, candidates: result.generated.length, inserted: plan.insert.length, updated: plan.update.length,
      stale: plan.stale.length, unchanged: plan.unchanged, keptDiscarded: plan.keptDiscarded, alreadyRegistered: result.alreadyRegistered,
      noPermission, failed, readiness, notes,
    };
    await finish(status, summary, failed > 0 ? "Falha ao gravar parte das recomendações." : null);
    return { status, ...summary };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado";
    await finish("falha", {}, message);
    if (request.productIds) {
      for (const id of request.productIds) await supabase.from("intelligence_queue").update({ last_error: message }).eq("product_id", id);
    }
    return { status: "falha", error: message };
  }
}

export interface DecisionRequest {
  id: string;
  status: RecStatus;
  reason: string;
  note: string;
  userId: string;
  userName: string;
  /** Ids of what the recommendation became in the hub document (opportunity, connection, activity). */
  converted: JsonObject | null;
}

export async function decideRecommendation(request: DecisionRequest): Promise<JsonObject> {
  if (!(request.status in REC_STATUS_LABELS)) return { ok: false, message: "Situação inválida." };
  const current = await supabase.from("intelligence_recommendations").select("history, payload").eq("id", request.id).maybeSingle();
  if (current.error || !current.data) return { ok: false, message: "Recomendação não encontrada." };
  const payload = isObject(current.data.payload) ? current.data.payload : {};
  const previous = isObject(payload["converted"]) ? payload["converted"] : {};
  const label = REC_STATUS_LABELS[request.status];
  const { data, error } = await supabase.from("intelligence_recommendations").update({
    status: request.status, decided_by: request.userId, decided_at: new Date().toISOString(),
    decision_reason: request.reason || null, decision_note: request.note || null,
    payload: request.converted ? { ...payload, converted: { ...previous, ...request.converted } } : payload,
    history: [...list(current.data.history), { at: new Date().toISOString(), by: request.userName, text: `${label}${request.reason ? ` — ${request.reason}` : ""}${request.note ? `: ${request.note}` : ""}` }],
  }).eq("id", request.id).select("id");
  if (error) return { ok: false, message: error.code === DENIED ? "Você não tem permissão para decidir sobre esta recomendação." : "Não foi possível gravar a decisão." };
  if (data.length === 0) return { ok: false, message: "Você não tem permissão para decidir sobre esta recomendação." };
  return { ok: true };
}

/** Pure calculations the screens ask for while drawing. */
export function intelCalc(op: string, input: Json): Json {
  if (op === "potential") return potentialSummary(list(input).filter(isObject)) as unknown as Json;
  if (op === "profiles" && isObject(input)) return buildProfiles(input, today()) as unknown as Json;
  if (op === "estimate" && isObject(input)) {
    const number = (value: Json | undefined) => (typeof value === "number" && Number.isFinite(value) ? value : null);
    return estimatePotential({ clients: number(input["clients"]), adoptionPct: number(input["adoptionPct"]), annualPerClient: number(input["annualPerClient"]) });
  }
  return null;
}
