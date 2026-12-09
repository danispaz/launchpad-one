import type { Json } from "@/integrations/supabase/types";
import type { JsonObject } from "@/lib/hub-state";

/**
 * Rule engine of "Conexões e oportunidades". Pure: it reads the document the screens hold
 * (already limited by the database to what the person may see) and returns product profiles
 * and recommendation candidates. It never fills a gap: a missing field is reported as missing.
 */
export const ENGINE_VERSION = "regras-1.0";

export const CRITERIA = [
  { key: "publicos", label: "Compatibilidade entre públicos", weight: 20 },
  { key: "necessidades", label: "Complementaridade das necessidades", weight: 25 },
  { key: "jornada", label: "Compatibilidade da jornada", weight: 15 },
  { key: "valor", label: "Potencial de geração de valor", weight: 15 },
  { key: "comercial", label: "Viabilidade comercial", weight: 10 },
  { key: "operacional", label: "Viabilidade operacional", weight: 10 },
  { key: "estrategico", label: "Alinhamento estratégico", weight: 5 },
] as const;
export type CriterionKey = (typeof CRITERIA)[number]["key"];

export const KIND_LABELS = {
  cross_sell: "Cross-sell",
  upsell: "Upsell",
  oferta_combinada: "Oferta combinada",
  produto_entrada: "Produto de entrada",
  recorrencia: "Receita recorrente",
  dependencia: "Dependência",
  sobreposicao: "Sobreposição",
  lacuna: "Lacuna no portfólio",
  nova_receita: "Nova fonte de receita",
  sinergia_operacional: "Sinergia operacional",
} as const;
export type RecKind = keyof typeof KIND_LABELS;
export const REC_KINDS = Object.keys(KIND_LABELS) as RecKind[];
/** Kinds the rules can produce today; the others need the semantic layer. */
export const RULE_KINDS: RecKind[] = ["cross_sell", "upsell", "oferta_combinada", "produto_entrada", "recorrencia", "dependencia", "sobreposicao", "lacuna", "sinergia_operacional"];
const BIDIRECTIONAL: ReadonlySet<RecKind> = new Set<RecKind>(["oferta_combinada", "sobreposicao", "sinergia_operacional"]);
/** Connection type of the map that a recommendation of each kind would confirm. */
export const LINK_TYPE_OF: Record<RecKind, string | null> = {
  cross_sell: "Cross-sell", upsell: "Upsell", oferta_combinada: "Complementar", produto_entrada: null, recorrencia: "Complementar",
  dependencia: "Dependência", sobreposicao: "Sobreposição", lacuna: null, nova_receita: null, sinergia_operacional: "Complementar",
};
/** Opportunity type of the matrix for each kind. */
export const OPP_KIND_OF: Record<RecKind, string> = {
  cross_sell: "Cross-sell", upsell: "Upsell", oferta_combinada: "Oferta combinada", produto_entrada: "Produto de entrada", recorrencia: "Recorrência",
  dependencia: "Gatilho comercial", sobreposicao: "Sobreposição", lacuna: "Lacuna no portfólio", nova_receita: "Nova fonte de receita", sinergia_operacional: "Oferta combinada",
};

export interface IntelSettings {
  enabled: boolean;
  auto: boolean;
  weights: Record<CriterionKey, number>;
  kinds: Record<RecKind, boolean>;
  minScore: number;
  minEvidence: number;
  limit: number;
  version: number;
}

export function defaultSettings(): IntelSettings {
  const weights = {} as Record<CriterionKey, number>;
  for (const criterion of CRITERIA) weights[criterion.key] = criterion.weight;
  const kinds = {} as Record<RecKind, boolean>;
  for (const kind of REC_KINDS) kinds[kind] = true;
  return { enabled: true, auto: true, weights, kinds, minScore: 45, minEvidence: 2, limit: 40, version: 1 };
}

function isObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function objects(value: Json | undefined): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}
function text(value: Json | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}
function clampNumber(value: Json | undefined, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

/** Settings as saved by the screens, with anything missing or out of range replaced by the default. */
export function normalizeSettings(raw: Json | undefined): IntelSettings {
  const base = defaultSettings();
  if (!isObject(raw)) return base;
  const weights = isObject(raw["weights"]) ? raw["weights"] : {};
  const kinds = isObject(raw["kinds"]) ? raw["kinds"] : {};
  for (const criterion of CRITERIA) base.weights[criterion.key] = clampNumber(weights[criterion.key], 0, 100, criterion.weight);
  for (const kind of REC_KINDS) if (kinds[kind] === false) base.kinds[kind] = false;
  return {
    ...base,
    enabled: raw["enabled"] !== false,
    auto: raw["auto"] !== false,
    minScore: clampNumber(raw["minScore"], 0, 100, base.minScore),
    minEvidence: clampNumber(raw["minEvidence"], 1, 10, base.minEvidence),
    limit: clampNumber(raw["limit"], 1, 200, base.limit),
    version: clampNumber(raw["version"], 1, 1_000_000, 1),
  };
}

/* ------------------------------------------------------------------ profiles */

export type Nature = "fato" | "validado" | "hipotese" | "inferencia";
export const NATURE_LABELS: Record<Nature, string> = {
  fato: "Fato cadastrado",
  validado: "Informação validada por especialista",
  hipotese: "Hipótese",
  inferencia: "Inferência por regra",
};

export interface Evidence {
  nature: Nature;
  productId: string;
  productName: string;
  page: string;
  module: string;
  field: string;
  text: string;
  rule: string;
}

const SHEET_PAGES: Record<string, [page: string, module: string]> = {
  estrategia: ["strategy", "Estratégia e visão"],
  comercial: ["commercial", "Modelagem comercial"],
  gtm: ["gtm", "Go-to-Market"],
  discovery: ["discovery", "Discovery e mercado"],
};
export const FIELD_LABELS: Record<string, string> = {
  "estrategia.publico": "Público-alvo", "estrategia.icp": "ICP — perfil de cliente ideal", "estrategia.personas": "Personas",
  "estrategia.jtbd": "Jobs to be Done", "estrategia.dores": "Dores e necessidades", "estrategia.problema": "Problema identificado",
  "estrategia.proposta": "Proposta de valor", "estrategia.bfunc": "Benefícios funcionais", "estrategia.bfin": "Benefícios financeiros",
  "estrategia.best": "Benefícios estratégicos", "estrategia.escopo": "Escopo da solução", "estrategia.incluido": "O que está incluído",
  "estrategia.naoinc": "O que não está incluído", "estrategia.jornada": "Jornada do cliente", "estrategia.eleg": "Critérios de elegibilidade",
  "comercial.receita": "Modelo de receita", "comercial.entregaveis": "Entregáveis contratados", "comercial.eleg": "Critérios de elegibilidade",
  "comercial.capac": "Capacidade operacional", "comercial.implant": "Processo de implantação", "comercial.entrega": "Processo de entrega",
  "comercial.atend": "Processo de atendimento", "comercial.resp": "Responsabilidades internas",
  "gtm.segm": "Segmentação", "gtm.canais": "Canais de distribuição", "gtm.aquis": "Estratégia de aquisição",
  "discovery.necessidades": "Pesquisa de necessidades", "discovery.evidencias": "Evidências coletadas",
};
const GROUPS = {
  publico: ["estrategia.publico", "estrategia.icp", "estrategia.personas", "gtm.segm"],
  necessidades: ["estrategia.dores", "estrategia.problema", "estrategia.jtbd", "discovery.necessidades"],
  oferta: ["estrategia.proposta", "estrategia.bfunc", "estrategia.bfin", "estrategia.best", "estrategia.escopo", "estrategia.incluido", "comercial.entregaveis"],
  escopo: ["estrategia.escopo", "estrategia.incluido", "comercial.entregaveis"],
  operacao: ["comercial.capac", "comercial.implant", "comercial.entrega", "comercial.atend", "comercial.resp"],
  canais: ["gtm.canais", "gtm.aquis"],
} as const;
type GroupKey = keyof typeof GROUPS;

export const JOURNEY = [
  { key: "necessidade", label: "Identificação da necessidade", words: [] },
  { key: "diagnostico", label: "Diagnóstico", words: ["diagnostic", "levantamento", "assessment"] },
  { key: "planejamento", label: "Planejamento", words: ["planejamento"] },
  { key: "implantacao", label: "Implantação", words: ["implantac", "implementac", "onboarding"] },
  { key: "execucao", label: "Execução", words: ["recuperac", "habilitac", "restituic", "equiparac", "execuc"] },
  { key: "monitoramento", label: "Monitoramento", words: ["monitoramento", "compliance", "conformidade", "acompanhamento"] },
  { key: "gestao", label: "Gestão recorrente", words: ["mensal", "assinatura", "recorrente", "bpo", "gestao continua"] },
  { key: "expansao", label: "Expansão", words: ["expansao"] },
] as const;
export type JourneyKey = (typeof JOURNEY)[number]["key"];
const RECURRING_WORDS = ["mensal", "assinatura", "recorrente", "compliance", "monitoramento", "acompanhamento", "bpo"];
const ONE_OFF_WORDS = ["diagnostic", "recuperac", "habilitac", "restituic", "implantac", "equiparac"];
const ONE_OFF_MODELS = new Set(["Projeto", "Êxito", "Transacional"]);

export interface ProfileSource {
  key: string;
  label: string;
  page: string;
  module: string;
  text: string;
  nature: Nature;
  reviewed: string;
}
export interface ReadinessItem {
  key: string;
  label: string;
  ok: boolean;
  page: string;
  module: string;
}
export interface Profile {
  id: string;
  name: string;
  short: string;
  bu: string;
  category: string;
  stage: string;
  priority: string;
  audience: string[];
  entry: boolean;
  revenue: { value: "Recorrente" | "Pontual" | null; inferred: boolean; basis: string };
  journey: { key: JourneyKey | null; inferred: boolean; basis: string };
  sources: ProfileSource[];
  plans: number;
  evidenceItems: number;
  readiness: { percent: number; items: ReadinessItem[]; stale: string[]; conflicts: string[] };
}

export function fold(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
const STOP = new Set([
  "para", "com", "que", "uma", "por", "dos", "das", "nos", "nas", "entre", "sobre", "como", "mais", "seus", "suas", "pela", "pelo", "esse",
  "essa", "este", "esta", "isso", "ser", "ter", "sao", "nao", "sem", "aos", "cada", "muito", "pode", "podem", "deve", "quando", "onde", "tambem",
  "cliente", "empresa", "produto", "servico", "solucao", "processo", "demonstrativo", "ficticio", "dados", "meio", "forma", "outro", "outra",
]);
function stem(word: string): string {
  if (word.endsWith("coes")) return `${word.slice(0, -4)}cao`;
  if (word.endsWith("oes")) return `${word.slice(0, -3)}ao`;
  if (word.endsWith("ais")) return `${word.slice(0, -3)}al`;
  if (word.endsWith("s") && word.length > 4) return word.slice(0, -1);
  return word;
}
export function tokens(value: string): Set<string> {
  const out = new Set<string>();
  for (const raw of fold(value).split(/[^a-z0-9]+/)) {
    if (raw.length < 4) continue;
    const word = stem(raw);
    if (!STOP.has(word)) out.add(word);
  }
  return out;
}
function overlap(a: Set<string>, b: Set<string>): { value: number; shared: string[] } | null {
  if (a.size === 0 || b.size === 0) return null;
  const shared = [...a].filter((word) => b.has(word));
  return { value: shared.length / Math.min(a.size, b.size), shared };
}
function excerpt(value: string): string {
  return value.length > 160 ? `${value.slice(0, 157)}…` : value;
}

const STALE_DAYS = 180;

export function buildProfile(product: JsonObject, today: string, docsCount = 0): Profile {
  const id = text(product["id"]);
  const name = text(product["name"]);
  const sheets = isObject(product["sheets"]) ? product["sheets"] : {};
  const sources: ProfileSource[] = [];
  const stale: string[] = [];
  for (const [key, label] of Object.entries(FIELD_LABELS)) {
    const [sheet = "", field = ""] = key.split(".");
    const sheetData = sheets[sheet];
    const cell = isObject(sheetData) ? sheetData[field] : undefined;
    if (!isObject(cell)) continue;
    const value = text(cell["v"]);
    if (!value) continue;
    const status = text(cell["st"]);
    const reviewed = text(cell["rev"]);
    const [page = "", module = ""] = SHEET_PAGES[sheet] ?? [];
    sources.push({ key, label, page, module, text: value, nature: status === "Validado" ? "validado" : status === "Em validação" ? "hipotese" : "fato", reviewed });
    if (/^\d{4}-\d{2}-\d{2}/.test(reviewed) && daysBetween(reviewed.slice(0, 10), today) > STALE_DAYS) stale.push(label);
  }
  const has = (...keys: string[]) => keys.some((key) => sources.some((source) => source.key === key));
  const audience = Array.isArray(product["audience"]) ? product["audience"].filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
  const folded = fold(name);

  const stored = text(product["revenue"]);
  const conflicts: string[] = [];
  let revenue: Profile["revenue"] = { value: null, inferred: false, basis: "" };
  const recurringWord = RECURRING_WORDS.find((word) => folded.includes(word));
  const oneOffWord = ONE_OFF_WORDS.find((word) => folded.includes(word));
  if (stored === "Recorrente") revenue = { value: "Recorrente", inferred: false, basis: "Modelo de receita: Recorrente" };
  else if (ONE_OFF_MODELS.has(stored)) revenue = { value: "Pontual", inferred: false, basis: `Modelo de receita: ${stored}` };
  else if (recurringWord) revenue = { value: "Recorrente", inferred: true, basis: `o nome contém “${recurringWord}”` };
  else if (oneOffWord) revenue = { value: "Pontual", inferred: true, basis: `o nome contém “${oneOffWord}”` };
  if (stored === "Recorrente" && oneOffWord && !recurringWord) conflicts.push(`Modelo de receita “Recorrente”, mas o nome sugere serviço pontual (“${oneOffWord}”).`);
  if (ONE_OFF_MODELS.has(stored) && recurringWord) conflicts.push(`Modelo de receita “${stored}”, mas o nome sugere serviço recorrente (“${recurringWord}”).`);

  let journey: Profile["journey"] = { key: null, inferred: false, basis: "" };
  for (const step of JOURNEY) {
    const word = step.words.find((candidate) => folded.includes(candidate));
    if (word) {
      journey = { key: step.key, inferred: true, basis: `o nome contém “${word}”` };
      break;
    }
  }

  const insights = objects(product["insights"]).length;
  const items: ReadinessItem[] = [
    { key: "icp", label: "ICP definido", ok: has("estrategia.icp"), page: "strategy", module: "Estratégia e visão" },
    { key: "proposta", label: "Proposta de valor definida", ok: has("estrategia.proposta"), page: "strategy", module: "Estratégia e visão" },
    { key: "publico", label: "Público-alvo identificado", ok: has("estrategia.publico") || audience.length > 0, page: "strategy", module: "Estratégia e visão" },
    { key: "dores", label: "Dores mapeadas", ok: has("estrategia.dores"), page: "strategy", module: "Estratégia e visão" },
    { key: "escopo", label: "Escopo documentado", ok: has("estrategia.escopo", "estrategia.incluido"), page: "strategy", module: "Estratégia e visão" },
    { key: "entregaveis", label: "Entregáveis definidos", ok: has("comercial.entregaveis"), page: "commercial", module: "Modelagem comercial" },
    { key: "receita", label: "Modelo de receita estruturado", ok: has("comercial.receita"), page: "commercial", module: "Modelagem comercial" },
    { key: "jornada", label: "Jornada do cliente mapeada", ok: has("estrategia.jornada"), page: "strategy", module: "Estratégia e visão" },
    { key: "eleg", label: "Critérios de elegibilidade", ok: has("estrategia.eleg", "comercial.eleg"), page: "strategy", module: "Estratégia e visão" },
    { key: "evidencias", label: "Evidências disponíveis", ok: has("discovery.evidencias") || insights > 0 || docsCount > 0, page: "discovery", module: "Discovery e mercado" },
  ];
  const filled = items.filter((item) => item.ok).length;

  return {
    id, name, short: text(product["short"]) || name, bu: text(product["bu"]), category: text(product["category"]), stage: text(product["stage"]),
    priority: text(product["priority"]), audience, entry: product["entry"] === true, revenue, journey, sources,
    plans: objects(product["plans"]).length, evidenceItems: insights + docsCount,
    readiness: { percent: Math.round((filled / items.length) * 100), items, stale, conflicts },
  };
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function buildProfiles(state: JsonObject, today: string): Profile[] {
  const docs = objects(state["docs"]);
  return objects(state["products"])
    .filter((product) => text(product["id"]))
    .map((product) => buildProfile(product, today, docs.filter((doc) => doc["pid"] === product["id"]).length));
}

/* ------------------------------------------------------------------ scoring */

export interface CriterionResult {
  key: CriterionKey;
  label: string;
  weight: number;
  /** 0–100, or null when the registered data does not allow a value. */
  value: number | null;
  /** Points this criterion adds to the score, or null when it was not scored. */
  contribution: number | null;
  note: string;
}
export interface Generated {
  key: string;
  kind: RecKind;
  productId: string;
  relatedId: string | null;
  title: string;
  score: number | null;
  confidence: number;
  coverage: number;
  fingerprint: string;
  payload: JsonObject;
}

const STAGE_ORDER = ["Estruturação", "Discovery", "Desenvolvimento", "Preparação comercial", "Pronto para lançamento", "Lançado", "Em evolução"];
const PRIORITY_VALUE: Record<string, number> = { "Crítica": 1, Alta: 0.8, "Média": 0.5, Baixa: 0.25 };

function groupTokens(profile: Profile, group: GroupKey): Set<string> {
  const keys: readonly string[] = GROUPS[group];
  return tokens(profile.sources.filter((source) => keys.includes(source.key)).map((source) => source.text).join(" "));
}
function groupEvidence(profile: Profile, group: GroupKey, rule: string, shared: string[]): Evidence[] {
  const keys: readonly string[] = GROUPS[group];
  return profile.sources
    .filter((source) => keys.includes(source.key) && shared.some((word) => tokens(source.text).has(word)))
    .slice(0, 2)
    .map((source) => ({ nature: source.nature, productId: profile.id, productName: profile.name, page: source.page, module: source.module, field: source.label, text: excerpt(source.text), rule }));
}
function headerEvidence(profile: Profile, field: string, value: string, rule: string, nature: Nature = "fato"): Evidence {
  return { nature, productId: profile.id, productName: profile.name, page: "manage", module: "Gerenciar produtos", field, text: value, rule };
}
function journeyIndex(profile: Profile): number {
  return JOURNEY.findIndex((step) => step.key === profile.journey.key);
}
function journeyLabel(profile: Profile): string {
  return JOURNEY.find((step) => step.key === profile.journey.key)?.label ?? "";
}

interface PairEvaluation {
  criteria: Record<CriterionKey, { value: number | null; note: string }>;
  evidence: Evidence[];
  audience: number | null;
  needs: number | null;
  operations: number | null;
  scope: { value: number; shared: string[] } | null;
  names: { value: number; shared: string[] } | null;
}

/** Everything the rules can say about offering `b` to who has `a`. Null means "not enough registered data". */
function evaluatePair(a: Profile, b: Profile): PairEvaluation {
  const evidence: Evidence[] = [];
  const criteria = {} as PairEvaluation["criteria"];

  // públicos
  const sharedTags = a.audience.filter((tag) => b.audience.some((other) => fold(other) === fold(tag)));
  const audienceText = overlap(groupTokens(a, "publico"), groupTokens(b, "publico"));
  let audience: number | null = null;
  const audienceNotes: string[] = [];
  if (a.audience.length > 0 && b.audience.length > 0) {
    const union = new Set([...a.audience, ...b.audience].map(fold)).size;
    audience = sharedTags.length > 0 ? 0.6 + 0.4 * (sharedTags.length / union) : 0;
    if (sharedTags.length > 0) {
      audienceNotes.push(`públicos em comum: ${sharedTags.join(", ")}`);
      evidence.push(headerEvidence(a, "Públicos", a.audience.join(", "), "publicos_em_comum"), headerEvidence(b, "Públicos", b.audience.join(", "), "publicos_em_comum"));
    } else audienceNotes.push("nenhum público cadastrado em comum");
  }
  if (audienceText) {
    audience = Math.max(audience ?? 0, audienceText.shared.length >= 2 ? audienceText.value : 0);
    if (audienceText.shared.length >= 2) {
      audienceNotes.push(`termos em comum nos textos de público: ${audienceText.shared.slice(0, 6).join(", ")}`);
      evidence.push(...groupEvidence(a, "publico", "publico_texto", audienceText.shared), ...groupEvidence(b, "publico", "publico_texto", audienceText.shared));
    }
  }
  criteria.publicos = { value: audience, note: audience === null ? "Dados insuficientes: público, ICP ou personas não cadastrados nos dois produtos." : audienceNotes.join("; ") };

  // necessidades
  const offerToNeeds = overlap(groupTokens(a, "oferta"), groupTokens(b, "necessidades"));
  const needsToOffer = overlap(groupTokens(a, "necessidades"), groupTokens(b, "oferta"));
  const needsToNeeds = overlap(groupTokens(a, "necessidades"), groupTokens(b, "necessidades"));
  const needCandidates = [offerToNeeds, needsToOffer, needsToNeeds].filter((item): item is { value: number; shared: string[] } => item !== null);
  let needs: number | null = null;
  if (needCandidates.length > 0) {
    const best = needCandidates.reduce((top, item) => (item.shared.length > top.shared.length ? item : top));
    needs = best.shared.length >= 2 ? best.value : 0;
    criteria.necessidades = { value: needs, note: best.shared.length >= 2 ? `termos em comum entre dores, problemas e benefícios: ${best.shared.slice(0, 6).join(", ")}` : "dores e benefícios cadastrados sem termos em comum" };
    if (best.shared.length >= 2) {
      evidence.push(...groupEvidence(a, "necessidades", "necessidades", best.shared), ...groupEvidence(a, "oferta", "necessidades", best.shared));
      evidence.push(...groupEvidence(b, "necessidades", "necessidades", best.shared), ...groupEvidence(b, "oferta", "necessidades", best.shared));
    }
  } else criteria.necessidades = { value: null, note: "Dados insuficientes: dores, problemas ou benefícios não cadastrados nos dois produtos." };

  // jornada
  const ia = journeyIndex(a);
  const ib = journeyIndex(b);
  if (ia >= 0 && ib >= 0) {
    const value = ib > ia ? (ib - ia === 1 ? 1 : 0.8) : ib === ia ? 0.4 : 0.25;
    criteria.jornada = { value, note: `${a.short}: ${journeyLabel(a)}; ${b.short}: ${journeyLabel(b)} (etapas inferidas pelo nome)` };
    evidence.push(headerEvidence(a, "Nome do produto", `${a.name} — etapa ${journeyLabel(a)}: ${a.journey.basis}`, "etapa_da_jornada", "inferencia"));
    evidence.push(headerEvidence(b, "Nome do produto", `${b.name} — etapa ${journeyLabel(b)}: ${b.journey.basis}`, "etapa_da_jornada", "inferencia"));
  } else criteria.jornada = { value: null, note: "Dados insuficientes: não foi possível situar os dois produtos na jornada." };

  // valor
  if (b.revenue.value) {
    const value = b.revenue.value === "Recorrente" ? (a.revenue.value === "Pontual" ? 1 : 0.6) : 0.4;
    criteria.valor = { value: a.entry ? Math.min(1, value + 0.1) : value, note: `${b.short}: receita ${b.revenue.value.toLowerCase()}${b.revenue.inferred ? " (inferida pelo nome)" : ""}${a.revenue.value ? `; ${a.short}: receita ${a.revenue.value.toLowerCase()}${a.revenue.inferred ? " (inferida pelo nome)" : ""}` : ""}. Não é estimativa financeira.` };
    for (const profile of [a, b]) {
      if (profile.revenue.value) evidence.push(headerEvidence(profile, profile.revenue.inferred ? "Nome do produto" : "Modelo de receita", profile.revenue.inferred ? `${profile.name} — receita ${profile.revenue.value.toLowerCase()}: ${profile.revenue.basis}` : profile.revenue.basis, "modelo_de_receita", profile.revenue.inferred ? "inferencia" : "fato"));
    }
  } else criteria.valor = { value: null, note: "Dados insuficientes: modelo de receita do produto recomendado não cadastrado." };

  // comercial
  const sameBu = a.bu !== "" && a.bu === b.bu;
  const maturity = (Math.max(0, STAGE_ORDER.indexOf(a.stage)) + Math.max(0, STAGE_ORDER.indexOf(b.stage))) / (2 * (STAGE_ORDER.length - 1));
  const channels = overlap(groupTokens(a, "canais"), groupTokens(b, "canais"));
  const commercialParts = [sameBu ? 0.7 : 0.4, maturity];
  if (channels) commercialParts.push(channels.shared.length >= 2 ? channels.value : 0);
  criteria.comercial = {
    value: commercialParts.reduce((sum, part) => sum + part, 0) / commercialParts.length,
    note: `${sameBu ? `mesma unidade de negócio (${a.bu})` : "unidades de negócio diferentes"}; estágios: ${a.stage || "—"} e ${b.stage || "—"}${channels ? (channels.shared.length >= 2 ? `; canais em comum: ${channels.shared.slice(0, 4).join(", ")}` : "; canais sem termos em comum") : "; canais não cadastrados"}`,
  };
  if (sameBu) evidence.push(headerEvidence(a, "Unidade de negócio", a.bu, "mesma_unidade"), headerEvidence(b, "Unidade de negócio", b.bu, "mesma_unidade"));

  // operacional
  const ops = overlap(groupTokens(a, "operacao"), groupTokens(b, "operacao"));
  const operations = ops ? (ops.shared.length >= 2 ? ops.value : 0) : null;
  criteria.operacional = { value: operations, note: ops ? (ops.shared.length >= 2 ? `processos e capacidade com termos em comum: ${ops.shared.slice(0, 6).join(", ")}` : "processos cadastrados sem termos em comum") : "Dados insuficientes: capacidade e processos operacionais não cadastrados nos dois produtos." };
  if (ops && ops.shared.length >= 2) evidence.push(...groupEvidence(a, "operacao", "operacao", ops.shared), ...groupEvidence(b, "operacao", "operacao", ops.shared));

  // estratégico
  const pa = PRIORITY_VALUE[a.priority];
  const pb = PRIORITY_VALUE[b.priority];
  criteria.estrategico = pa !== undefined && pb !== undefined
    ? { value: (pa + pb) / 2, note: `prioridades: ${a.priority} e ${b.priority}` }
    : { value: null, note: "Dados insuficientes: prioridade não cadastrada." };

  const scope = overlap(groupTokens(a, "escopo"), groupTokens(b, "escopo"));
  const names = overlap(tokens(a.name), tokens(b.name));
  return { criteria, evidence, audience, needs, operations, scope, names };
}

function scoreOf(evaluation: PairEvaluation, settings: IntelSettings): { score: number | null; coverage: number; criteria: CriterionResult[] } {
  const total = CRITERIA.reduce((sum, criterion) => sum + settings.weights[criterion.key], 0);
  const covered = CRITERIA.reduce((sum, criterion) => sum + (evaluation.criteria[criterion.key].value === null ? 0 : settings.weights[criterion.key]), 0);
  const criteria = CRITERIA.map((criterion): CriterionResult => {
    const result = evaluation.criteria[criterion.key];
    const weight = settings.weights[criterion.key];
    return {
      key: criterion.key, label: criterion.label, weight, note: result.note,
      value: result.value === null ? null : Math.round(result.value * 100),
      contribution: result.value === null || covered === 0 ? null : Math.round(((result.value * weight) / covered) * 1000) / 10,
    };
  });
  const score = covered === 0 ? null : Math.round(CRITERIA.reduce((sum, criterion) => sum + (evaluation.criteria[criterion.key].value ?? 0) * settings.weights[criterion.key], 0) / covered * 100);
  return { score, coverage: total === 0 ? 0 : Math.round((covered / total) * 100), criteria };
}

/** How much the registered data supports the reading; unrelated to the score and to any chance of sale. */
function confidenceOf(coverage: number, evidence: Evidence[], profiles: Profile[]): number {
  const registered = evidence.filter((item) => item.nature !== "inferencia").length;
  const inferred = evidence.length - registered;
  const readiness = profiles.reduce((sum, profile) => sum + profile.readiness.percent, 0) / Math.max(1, profiles.length);
  const base = 0.5 * coverage + 30 * Math.min(1, registered / 4) + 0.2 * readiness;
  return Math.max(5, Math.min(100, Math.round(base - (registered === 0 && inferred > 0 ? 10 : 0))));
}

function hash(value: string): string {
  let h = 5381;
  for (let i = 0; i < value.length; i++) h = ((h << 5) + h + value.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function dedupe(list: Evidence[]): Evidence[] {
  const seen = new Set<string>();
  return list.filter((item) => {
    const key = `${item.productId}|${item.field}|${item.rule}|${item.text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function missingOf(profiles: Profile[]): Json[] {
  return profiles.flatMap((profile) => profile.readiness.items.filter((item) => !item.ok).map((item) => ({ productId: profile.id, product: profile.short, label: item.label, page: item.page, module: item.module })));
}

export function recKey(kind: RecKind, productId: string, relatedId: string | null, need = ""): string {
  const pair = relatedId && BIDIRECTIONAL.has(kind) ? [productId, relatedId].sort().join("~") : `${productId}>${relatedId ?? ""}`;
  return `${kind}|${pair}|${need}`;
}

export interface AnalysisResult {
  profiles: Profile[];
  generated: Generated[];
  /** Candidates left out because the same relation is already registered by hand. */
  alreadyRegistered: number;
  notes: string[];
}

/**
 * Runs the rules. `scope` limits the result to candidates involving those products (null = whole visible portfolio).
 */
export function analyze(state: JsonObject, settings: IntelSettings, today: string, scope: ReadonlySet<string> | null = null): AnalysisResult {
  const profiles = buildProfiles(state, today);
  const links = objects(state["links"]);
  const opps = objects(state["opps"]);
  const generated: Generated[] = [];
  const notes: string[] = [];
  let alreadyRegistered = 0;
  const inScope = (...ids: (string | null)[]) => scope === null || ids.some((id) => id !== null && scope.has(id));

  const add = (kind: RecKind, a: Profile, b: Profile | null, input: {
    title: string; summary: string; rules: string[]; evidence: Evidence[]; evaluation: PairEvaluation | null; need?: string;
    benefit?: string; trigger: string; nextAction: string; risks: string; complexity: string; assumptions: string[]; extra?: JsonObject;
  }) => {
    if (!settings.kinds[kind] || !inScope(a.id, b?.id ?? null)) return;
    const oppKind = OPP_KIND_OF[kind];
    const sameOpp = opps.find((opp) => opp["kind"] === oppKind && opp["status"] !== "Descartada" && (
      (opp["from"] === a.id && (opp["to"] ?? null) === (b?.id ?? null)) || (b !== null && BIDIRECTIONAL.has(kind) && opp["from"] === b.id && opp["to"] === a.id)));
    if (sameOpp) {
      alreadyRegistered++;
      return;
    }
    const scored = input.evaluation ? scoreOf(input.evaluation, settings) : { score: null, coverage: 0, criteria: [] as CriterionResult[] };
    const usesScore = kind !== "sobreposicao" && kind !== "lacuna" && kind !== "dependencia" && input.evaluation !== null;
    const evidence = dedupe(input.evidence);
    if (evidence.length < settings.minEvidence) return;
    if (usesScore && (scored.score === null || scored.score < settings.minScore)) return;
    const involved = b ? [a, b] : [a];
    const linkType = LINK_TYPE_OF[kind];
    const existingLink = b && linkType
      ? links.find((link) => link["type"] === linkType && ((link["from"] === a.id && link["to"] === b.id) || (BIDIRECTIONAL.has(kind) && link["from"] === b.id && link["to"] === a.id)))
      : undefined;
    const coverage = usesScore ? scored.coverage : Math.round(involved.reduce((sum, profile) => sum + profile.readiness.percent, 0) / involved.length);
    const payload: JsonObject = {
      summary: input.summary,
      direction: b ? (BIDIRECTIONAL.has(kind) ? "bidirecional" : "direcional") : "produto",
      criteria: usesScore ? (scored.criteria as unknown as Json) : [],
      evidence: evidence as unknown as Json,
      rules: input.rules,
      missing: missingOf(involved),
      assumptions: input.assumptions,
      benefit: input.benefit ?? "",
      trigger: input.trigger,
      nextAction: input.nextAction,
      risks: input.risks,
      complexity: input.complexity,
      existingLinkId: existingLink ? text(existingLink["id"]) : "",
      ...(input.extra ?? {}),
    };
    const fingerprint = hash(JSON.stringify([kind, usesScore ? scored.criteria.map((item) => [item.key, item.value, item.weight]) : [], evidence.map((item) => [item.productId, item.field, item.text]), settings.version]));
    generated.push({
      key: recKey(kind, a.id, b?.id ?? null, input.need ?? ""), kind, productId: a.id, relatedId: b?.id ?? null, title: input.title,
      score: usesScore ? scored.score : null, confidence: confidenceOf(coverage, evidence, involved), coverage, fingerprint, payload,
    });
  };

  const benefitOf = (profile: Profile): string => {
    const source = profile.sources.find((item) => item.key === "estrategia.bfin" || item.key === "estrategia.bfunc" || item.key === "estrategia.proposta");
    return source ? excerpt(source.text) : "";
  };

  for (const a of profiles) {
    for (const b of profiles) {
      if (a.id === b.id) continue;
      const evaluation = evaluatePair(a, b);
      const sameBu = a.bu !== "" && a.bu === b.bu;
      const ia = journeyIndex(a);
      const ib = journeyIndex(b);
      const audienceOk = (evaluation.audience ?? 0) >= 0.5;

      // Receita recorrente: serviço pontual seguido de acompanhamento contínuo.
      if (a.revenue.value === "Pontual" && b.revenue.value === "Recorrente" && (ia < 0 || ib < 0 || ib > ia) && (sameBu || audienceOk)) {
        add("recorrencia", a, b, {
          title: `${a.short} seguido de ${b.short}`,
          summary: `${a.short} é uma entrega pontual e ${b.short} tem receita recorrente${sameBu ? `, na mesma unidade de negócio (${a.bu})` : ""}. Hipótese: quem contrata ${a.short} pode precisar de ${b.short} como acompanhamento contínuo. Precisa de validação com clientes.`,
          rules: ["pontual_seguido_de_recorrente", ...(sameBu ? ["mesma_unidade"] : []), ...(audienceOk ? ["publicos_em_comum"] : [])],
          evidence: evaluation.evidence, evaluation, benefit: benefitOf(b),
          trigger: `Conclusão da entrega de ${a.short} (sugestão por regra).`,
          nextAction: `Confirmar com o responsável por ${b.short} se o cliente de ${a.short} atende aos critérios de elegibilidade.`,
          risks: "Públicos podem não coincidir; elegibilidade não verificada.", complexity: sameBu ? "Baixa (mesma unidade de negócio)" : "A avaliar (unidades diferentes)",
          assumptions: ["O cliente do serviço pontual continua tendo a necessidade depois da entrega.", ...(a.revenue.inferred || b.revenue.inferred ? ["Modelo de receita inferido pelo nome do produto, não cadastrado."] : [])],
        });
      }

      // Cross-sell: mesmo público e necessidades complementares.
      if (audienceOk && (evaluation.needs ?? 0) >= 0.3) {
        add("cross_sell", a, b, {
          title: `Oferecer ${b.short} a clientes de ${a.short}`,
          summary: `Os dois produtos têm público compatível e textos de dores e benefícios com termos em comum. Hipótese de venda cruzada de ${b.short} para a base de ${a.short}.`,
          rules: ["publicos_em_comum", "necessidades_complementares"], evidence: evaluation.evidence, evaluation, benefit: benefitOf(b),
          trigger: "A definir com o Comercial.", nextAction: `Validar com clientes de ${a.short} se a necessidade atendida por ${b.short} existe.`,
          risks: "Semelhança de termos não comprova necessidade real.", complexity: sameBu ? "Baixa (mesma unidade de negócio)" : "A avaliar (unidades diferentes)",
          assumptions: ["Termos em comum nos cadastros indicam necessidade relacionada."],
        });
      }

      // Dependência registrada em Riscos e dependências que cita outro produto.
      const dependency = objects(state["risks"]).find((risk) => risk["pid"] === a.id && risk["kind"] === "Dependência" && risk["status"] !== "Fechado"
        && [b.name, b.short].some((label) => label.length >= 4 && fold(`${text(risk["name"])} ${text(risk["desc"])}`).includes(fold(label))));
      if (dependency) {
        add("dependencia", a, b, {
          title: `${a.short} depende de ${b.short}`,
          summary: `Há uma dependência aberta registrada em ${a.short} que cita ${b.short}. A relação ainda não aparece no mapa como dependência.`,
          rules: ["dependencia_registrada"], evaluation: null, need: text(dependency["id"]),
          evidence: [
            { nature: "fato", productId: a.id, productName: a.name, page: "risks", module: "Riscos e dependências", field: "Dependência", text: excerpt(text(dependency["name"]) || text(dependency["desc"])), rule: "dependencia_registrada" },
            headerEvidence(b, "Nome do produto", b.name, "dependencia_registrada"),
          ],
          trigger: "", nextAction: "Confirmar a dependência no mapa de relacionamento ou encerrá-la em Riscos e dependências.",
          risks: "Dependência não tratada pode atrasar o lançamento.", complexity: "A avaliar", assumptions: [], extra: { dependencyNature: "confirmada" },
        });
      }

      if (a.id > b.id) continue; // relações bidirecionais: uma vez por par

      // Sobreposição: nomes ou escopos quase iguais.
      const nameHit = evaluation.names && evaluation.names.shared.length >= 3 && evaluation.names.value >= 0.6;
      const scopeHit = evaluation.scope && evaluation.scope.shared.length >= 4 && evaluation.scope.value >= 0.5;
      if (nameHit || scopeHit) {
        const shared = (scopeHit ? evaluation.scope?.shared : evaluation.names?.shared) ?? [];
        add("sobreposicao", a, b, {
          title: `Possível sobreposição: ${a.short} e ${b.short}`,
          summary: `${scopeHit ? "Escopo e entregáveis" : "Nomes"} com termos em comum (${shared.slice(0, 6).join(", ")}). Pode ser a mesma solução com variações (por exemplo, por região) ou escopos duplicados. Semelhança não comprova concorrência interna: é um ponto a investigar.`,
          rules: [scopeHit ? "escopo_semelhante" : "nome_semelhante"], evaluation: null,
          evidence: [
            ...(scopeHit ? [...groupEvidence(a, "escopo", "escopo_semelhante", shared), ...groupEvidence(b, "escopo", "escopo_semelhante", shared)] : []),
            headerEvidence(a, "Nome do produto", a.name, "nome_semelhante"), headerEvidence(b, "Nome do produto", b.name, "nome_semelhante"),
          ],
          trigger: "", nextAction: "Comparar escopo, entregáveis e público dos dois produtos e decidir entre diferenciar, consolidar ou manter.",
          risks: "Duplicidade operacional e confusão no posicionamento comercial, se confirmada.", complexity: "A avaliar", assumptions: ["Termos iguais no nome ou no escopo indicam soluções parecidas."],
          extra: { similarity: Math.round(((scopeHit ? evaluation.scope?.value : evaluation.names?.value) ?? 0) * 100), paths: ["Investigar", "Diferenciar", "Consolidar", "Revisar escopo"] },
        });
      }

      // Oferta combinada: mesmo público e etapas seguidas da jornada.
      if (audienceOk && ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1) {
        const [first, second] = ia < ib ? [a, b] : [b, a];
        add("oferta_combinada", a, b, {
          title: `Oferta integrada: ${first.short} + ${second.short}`,
          summary: `Público compatível e etapas seguidas da jornada (${journeyLabel(first)} → ${journeyLabel(second)}). Hipótese de solução integrada; nenhuma oferta nova é aprovada automaticamente.`,
          rules: ["publicos_em_comum", "etapas_seguidas_da_jornada"], evidence: evaluation.evidence, evaluation, benefit: benefitOf(second),
          trigger: "A definir com o Comercial.", nextAction: "Definir problema atendido, proposta de valor integrada e pontos a validar.",
          risks: "Complexidade operacional de entregar dois produtos juntos.", complexity: sameBu ? "Média" : "Alta (unidades diferentes)",
          assumptions: ["Etapas da jornada inferidas pelo nome dos produtos."], extra: { provisionalName: `${first.short} + ${second.short}` },
        });
      }

      // Sinergia operacional: processos e capacidade parecidos.
      if ((evaluation.operations ?? 0) >= 0.4) {
        add("sinergia_operacional", a, b, {
          title: `Sinergia operacional: ${a.short} e ${b.short}`,
          summary: "Processos, capacidade ou responsabilidades internas descritos com termos em comum. Pode haver compartilhamento de equipe, processo ou tecnologia.",
          rules: ["operacao_em_comum"], evidence: evaluation.evidence.filter((item) => item.rule === "operacao" || item.rule === "mesma_unidade"), evaluation,
          trigger: "", nextAction: "Mapear com Operações o que pode ser compartilhado e o ganho esperado.",
          risks: "Capacidade compartilhada pode virar gargalo.", complexity: "A avaliar", assumptions: ["Termos em comum indicam processos parecidos."],
        });
      }
    }
  }

  for (const a of profiles) {
    // Produto de entrada: marcado no cadastro ou situado no diagnóstico.
    if (a.entry || a.journey.key === "diagnostico") {
      add("produto_entrada", a, null, {
        title: `${a.short} como porta de entrada`,
        summary: a.entry
          ? `${a.short} está marcado como produto de entrada. Avalie na aba Jornada integrada quais soluções podem ser oferecidas depois.`
          : `${a.short} está na etapa de diagnóstico (${a.journey.basis}), que costuma anteceder outras contratações. Hipótese: pode funcionar como porta de entrada para o portfólio.`,
        rules: [a.entry ? "marcado_como_entrada" : "etapa_de_diagnostico"], evaluation: null,
        evidence: [
          a.entry ? headerEvidence(a, "Produto de entrada", "Porta de entrada para o portfólio", "marcado_como_entrada") : headerEvidence(a, "Nome do produto", `${a.name} — ${a.journey.basis}`, "etapa_de_diagnostico", "inferencia"),
          ...(a.bu ? [headerEvidence(a, "Unidade de negócio", a.bu, "mesma_unidade")] : []),
        ],
        trigger: "", nextAction: "Avaliar barreiras de contratação e quais produtos oferecer na sequência.",
        risks: "Sem dados de clientes, o papel de porta de entrada é apenas hipótese.", complexity: "Baixa", assumptions: a.entry ? [] : ["Etapa da jornada inferida pelo nome do produto."],
      });
    }
    // Upsell: mais de um plano cadastrado.
    if (a.plans >= 2) {
      add("upsell", a, null, {
        title: `Evolução entre planos de ${a.short}`,
        summary: `${a.short} tem ${a.plans} planos cadastrados. Hipótese de migração de clientes para planos superiores.`,
        rules: ["planos_cadastrados"], evaluation: null,
        evidence: [
          { nature: "fato", productId: a.id, productName: a.name, page: "commercial", module: "Modelagem comercial", field: "Planos e ofertas", text: `${a.plans} planos cadastrados`, rule: "planos_cadastrados" },
          headerEvidence(a, "Estágio", a.stage, "planos_cadastrados"),
        ],
        trigger: "A definir com o Comercial.", nextAction: "Definir critérios e gatilhos de migração entre planos.",
        risks: "Diferença entre planos pode não justificar a migração.", complexity: "Baixa", assumptions: [],
      });
    }
    // Lacuna: necessidade registrada fora do escopo, sem produto visível que a cubra.
    const excluded = a.sources.find((source) => source.key === "estrategia.naoinc");
    if (excluded) {
      const wanted = tokens(excluded.text);
      const covering = profiles.find((other) => other.id !== a.id && (overlap(wanted, groupTokens(other, "escopo"))?.shared.length ?? 0) >= 2);
      if (!covering && wanted.size >= 2) {
        add("lacuna", a, null, {
          title: `Fora do escopo de ${a.short}, sem produto correspondente`,
          summary: `O item “O que não está incluído” de ${a.short} descreve algo que nenhum outro produto visível para você cobre no escopo cadastrado. É uma lacuna da base cadastrada, não uma oportunidade de mercado comprovada; a base de produtos pode estar incompleta.`,
          rules: ["fora_do_escopo_sem_cobertura"], evaluation: null, need: hash(excluded.text),
          evidence: [
            { nature: excluded.nature, productId: a.id, productName: a.name, page: excluded.page, module: excluded.module, field: excluded.label, text: excerpt(excluded.text), rule: "fora_do_escopo_sem_cobertura" },
            headerEvidence(a, "Unidade de negócio", a.bu || "—", "fora_do_escopo_sem_cobertura"),
          ],
          trigger: "", nextAction: "Verificar se a necessidade é atendida por produto ainda não cadastrado, por parceiro ou se justifica nova oferta.",
          risks: "Base de produtos incompleta pode gerar falsa lacuna.", complexity: "A avaliar", assumptions: ["Só os produtos visíveis para quem analisou foram considerados."],
        });
      }
    }
  }

  if (!settings.kinds.nova_receita) notes.push("Tipo “Nova fonte de receita” desativado.");
  else notes.push("“Nova fonte de receita” depende da análise semântica com IA, ainda não ativada.");
  const insufficient = profiles.filter((profile) => profile.readiness.percent < 40).length;
  if (insufficient > 0) notes.push(`${insufficient} produto(s) com menos de 40% das informações necessárias: recomendações com baixa confiança.`);

  generated.sort((x, y) => (y.score ?? -1) - (x.score ?? -1) || y.confidence - x.confidence || x.key.localeCompare(y.key));
  if (generated.length > settings.limit) {
    notes.push(`${generated.length - settings.limit} candidata(s) acima do limite de ${settings.limit} recomendações ficaram de fora.`);
    generated.length = settings.limit;
  }
  return { profiles, generated, alreadyRegistered, notes };
}

/* ------------------------------------------------------------------ syncing with what is stored */

export const REC_STATUS_LABELS = {
  nova: "Nova",
  em_avaliacao: "Em avaliação",
  aguardando_informacoes: "Aguardando informações",
  aprovada_investigacao: "Aprovada para investigação",
  convertida: "Convertida em oportunidade",
  descartada: "Descartada",
  adiada: "Adiada",
  desatualizada: "Desatualizada",
} as const;
export type RecStatus = keyof typeof REC_STATUS_LABELS;

export interface StoredRec {
  id: string;
  dedupe_key: string;
  status: RecStatus;
  fingerprint: string;
  score: number | null;
  source: string;
  product_id: string;
  related_product_id: string | null;
}
export interface SyncPlan {
  insert: Generated[];
  update: { id: string; rec: Generated; status: RecStatus; note: string }[];
  stale: string[];
  unchanged: number;
  /** Discarded recommendations left alone because nothing they were based on changed. */
  keptDiscarded: number;
}

const OPEN: ReadonlySet<RecStatus> = new Set<RecStatus>(["nova", "em_avaliacao", "aguardando_informacoes", "adiada"]);

export function planSync(stored: StoredRec[], generated: Generated[], scope: ReadonlySet<string> | null, visible: ReadonlySet<string>): SyncPlan {
  const plan: SyncPlan = { insert: [], update: [], stale: [], unchanged: 0, keptDiscarded: 0 };
  const byKey = new Map(stored.map((rec) => [rec.dedupe_key, rec]));
  const produced = new Set<string>();
  for (const rec of generated) {
    produced.add(rec.key);
    const known = byKey.get(rec.key);
    if (!known) {
      plan.insert.push(rec);
      continue;
    }
    if (known.fingerprint === rec.fingerprint) {
      if (known.status === "desatualizada") plan.update.push({ id: known.id, rec, status: "nova", note: "Voltou a ser identificada pela análise." });
      else if (known.status === "descartada") plan.keptDiscarded++;
      else plan.unchanged++;
      continue;
    }
    const reopened = known.status === "descartada" || known.status === "desatualizada";
    plan.update.push({
      id: known.id, rec, status: reopened ? "nova" : known.status,
      note: reopened ? "Reavaliada: as informações usadas na análise mudaram." : known.score !== rec.score ? `Pontuação alterada de ${known.score ?? "—"} para ${rec.score ?? "—"}.` : "Evidências atualizadas.",
    });
  }
  for (const rec of stored) {
    if (produced.has(rec.dedupe_key) || rec.source !== "regras" || !OPEN.has(rec.status)) continue;
    const gone = !visible.has(rec.product_id) || (rec.related_product_id !== null && !visible.has(rec.related_product_id));
    const touched = scope === null || scope.has(rec.product_id) || (rec.related_product_id !== null && scope.has(rec.related_product_id));
    if (gone || touched) plan.stale.push(rec.id);
  }
  return plan;
}

/* ------------------------------------------------------------------ financial potential */

export interface PotentialSummary {
  identified: number;
  validating: number;
  validated: number;
  projected: number;
  realized: number;
  /** Active opportunities with no estimate: counted, never added as zero. */
  noEstimate: number;
  discarded: number;
  active: number;
}

/** Potential by validation status. Discarded opportunities are left out of every total. */
export function potentialSummary(opps: JsonObject[]): PotentialSummary {
  const summary: PotentialSummary = { identified: 0, validating: 0, validated: 0, projected: 0, realized: 0, noEstimate: 0, discarded: 0, active: 0 };
  const amount = (value: Json | undefined) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
  for (const opp of opps) {
    if (opp["status"] === "Descartada") {
      summary.discarded++;
      continue;
    }
    summary.active++;
    const potential = amount(opp["potential"]);
    if (potential === 0) summary.noEstimate++;
    else if (opp["status"] === "Validada") summary.validated += potential;
    else if (opp["status"] === "Em validação") summary.validating += potential;
    else summary.identified += potential;
    summary.projected += amount(opp["projected"]);
    summary.realized += amount(opp["realized"]);
  }
  return summary;
}

/** Potential anual = clientes elegíveis × taxa de adesão × receita anual por cliente. Null while any premise is missing. */
export function estimatePotential(input: { clients: number | null; adoptionPct: number | null; annualPerClient: number | null }): number | null {
  const { clients, adoptionPct, annualPerClient } = input;
  if (clients === null || adoptionPct === null || annualPerClient === null) return null;
  if (!(clients > 0) || !(adoptionPct > 0) || !(annualPerClient > 0) || adoptionPct > 100) return null;
  return Math.round(clients * (adoptionPct / 100) * annualPerClient);
}
