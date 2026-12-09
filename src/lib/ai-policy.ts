import type { Json } from "@/integrations/supabase/types";
import { FIELD_LABELS } from "@/lib/intel-engine";

/**
 * Who may send what to an external AI service. Kept in `app_settings.ai_policy` (superadmin only).
 * Nothing in the app calls an AI provider without asking `aiDecision` first and passing the text through `sanitizeForAi`.
 */
export const AI_PROVIDERS = { none: "Nenhum (somente motor de regras interno)", lovable: "Lovable AI" } as const;
export type AiProvider = keyof typeof AI_PROVIDERS;

/** Fields that may never be authorized: prices, costs, margins and contract terms. */
const NEVER_FIELDS = new Set(["comercial.receita"]);
export const AI_FIELD_OPTIONS = Object.entries(FIELD_LABELS).filter(([key]) => !NEVER_FIELDS.has(key)).map(([key, label]) => ({ key, label }));
const DEFAULT_FIELDS = ["estrategia.publico", "estrategia.icp", "estrategia.dores", "estrategia.problema", "estrategia.proposta", "estrategia.bfunc", "estrategia.escopo", "estrategia.incluido"];

export interface AiPolicy {
  /** Corporate authorization on record. Without it only fictitious products may be used, for tests. */
  authorized: boolean;
  authorizedBy: string;
  authorizedAt: string;
  provider: AiProvider;
  /** C0, C1 and C2 can be switched; C3 and C4 are always blocked. */
  levels: { 0: boolean; 1: boolean; 2: boolean };
  testWithDemo: boolean;
  /** Per product: false switches AI off; true is the specific exception a C2 product needs. */
  products: Record<string, boolean>;
  fields: string[];
  dailyLimit: number;
  monthlyCostLimitUsd: number;
}

export function defaultPolicy(): AiPolicy {
  return {
    authorized: false, authorizedBy: "", authorizedAt: "", provider: "none", levels: { 0: true, 1: false, 2: false },
    testWithDemo: true, products: {}, fields: [...DEFAULT_FIELDS], dailyLimit: 50, monthlyCostLimitUsd: 20,
  };
}

function isRecord(value: Json | undefined): value is { [key: string]: Json | undefined } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function bounded(value: Json | undefined, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function normalizePolicy(raw: Json | undefined): AiPolicy {
  const base = defaultPolicy();
  if (!isRecord(raw)) return base;
  const levels = isRecord(raw["levels"]) ? raw["levels"] : {};
  const products: Record<string, boolean> = {};
  if (isRecord(raw["products"])) for (const [id, on] of Object.entries(raw["products"])) if (typeof on === "boolean") products[id] = on;
  const allowed = new Set(AI_FIELD_OPTIONS.map((field) => field.key));
  return {
    authorized: raw["authorized"] === true,
    authorizedBy: typeof raw["authorizedBy"] === "string" ? raw["authorizedBy"] : "",
    authorizedAt: typeof raw["authorizedAt"] === "string" ? raw["authorizedAt"] : "",
    provider: raw["provider"] === "lovable" ? "lovable" : "none",
    levels: { 0: levels["0"] !== false, 1: levels["1"] === true, 2: levels["2"] === true },
    testWithDemo: raw["testWithDemo"] !== false,
    products,
    fields: Array.isArray(raw["fields"]) ? raw["fields"].filter((key): key is string => typeof key === "string" && allowed.has(key)) : base.fields,
    dailyLimit: bounded(raw["dailyLimit"], 0, 10_000, base.dailyLimit),
    monthlyCostLimitUsd: bounded(raw["monthlyCostLimitUsd"], 0, 100_000, base.monthlyCostLimitUsd),
  };
}

/** Everything switched off at once; the record of who authorized is cleared. */
export function revokedPolicy(policy: AiPolicy): AiPolicy {
  return { ...policy, authorized: false, authorizedBy: "", authorizedAt: "", provider: "none", levels: { 0: false, 1: false, 2: false }, testWithDemo: false, products: {} };
}

export interface AiSubject {
  id: string;
  classification: number;
  isDemo: boolean;
}
export interface AiDecision {
  allowed: boolean;
  reason: string;
}

export function aiDecision(policy: AiPolicy, product: AiSubject, usedToday = 0): AiDecision {
  const block = (reason: string): AiDecision => ({ allowed: false, reason });
  if (policy.provider === "none") return block("Nenhum provedor de IA autorizado.");
  if (!Number.isInteger(product.classification) || product.classification < 0 || product.classification > 4) return block("Classificação do produto desconhecida.");
  if (product.classification >= 3) return block("C3 e C4 nunca são enviados a serviços externos de IA.");
  if (policy.products[product.id] === false) return block("IA desativada para este produto.");
  if (policy.dailyLimit <= usedToday) return block("Limite diário de processamento atingido.");
  if (!policy.authorized) {
    if (!policy.testWithDemo) return block("Sem autorização corporativa.");
    if (!product.isDemo) return block("Sem autorização corporativa: somente dados fictícios podem ser usados em testes.");
    if (product.classification > 1) return block("Testes com dados fictícios aceitam apenas C0 e C1.");
    return { allowed: true, reason: "Teste com dados fictícios." };
  }
  if (product.classification === 0) return policy.levels[0] ? { allowed: true, reason: "C0 permitido." } : block("C0 desativado na política.");
  if (product.classification === 1) return policy.levels[1] ? { allowed: true, reason: "C1 permitido com autorização corporativa." } : block("C1 não liberado na política.");
  if (!policy.levels[2]) return block("C2 bloqueado por padrão.");
  return policy.products[product.id] === true ? { allowed: true, reason: "C2 com autorização específica para o produto." } : block("C2 exige autorização específica para o produto.");
}

const PATTERNS: [RegExp, string][] = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[e-mail removido]"],
  [/\bhttps?:\/\/\S+/gi, "[link removido]"],
  [/\b(?:senha|password|token|api[ _-]?key|chave(?: de acesso)?)\s*[:=]\s*\S+/gi, "[credencial removida]"],
  [/\b(?:sk|pk|sb|ghp|xox[abp])[-_][A-Za-z0-9_-]{12,}\b/g, "[credencial removida]"],
  [/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, "[CNPJ removido]"],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF removido]"],
  [/\bcontrato\s*(?:n[ºo°.]?\s*)?[\w./-]*\d[\w./-]*/gi, "[contrato removido]"],
  [/(?:R\$|US\$|€)\s?\d[\d.,]*(?:\s?(?:mil|milhão|milhões|mi|bi|k))?/gi, "[valor removido]"],
  [/\b\d[\d.,]*\s?(?:mil|milhão|milhões|mi|bi)\s+(?:de\s+)?reais\b/gi, "[valor removido]"],
  [/\b\d+(?:[.,]\d+)?\s?%/g, "[percentual removido]"],
  [/(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, "[telefone removido]"],
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Removes personal data, client and contract identification, credentials and financial figures from a text. */
export function sanitizeForAi(input: string, knownNames: string[] = []): { text: string; removed: number } {
  let removed = 0;
  let text = input;
  for (const name of knownNames.map((item) => item.trim()).filter((item) => item.length >= 3).sort((a, b) => b.length - a.length)) {
    text = text.replace(new RegExp(`(?<![\\p{L}\\d])${escapeRegExp(name)}(?![\\p{L}\\d])`, "giu"), () => {
      removed++;
      return "[nome removido]";
    });
  }
  for (const [pattern, replacement] of PATTERNS) {
    text = text.replace(pattern, () => {
      removed++;
      return replacement;
    });
  }
  return { text, removed };
}

/** Only authorized fields leave, each one sanitized. Returns what would be sent and what was held back. */
export function prepareForAi(policy: AiPolicy, sources: { key: string; label: string; text: string }[], knownNames: string[] = []) {
  const allowed = new Set(policy.fields);
  const sent: { key: string; label: string; text: string }[] = [];
  const withheld: string[] = [];
  let removed = 0;
  for (const source of sources) {
    if (!allowed.has(source.key) || NEVER_FIELDS.has(source.key)) {
      withheld.push(source.label);
      continue;
    }
    const clean = sanitizeForAi(source.text, knownNames);
    removed += clean.removed;
    sent.push({ key: source.key, label: source.label, text: clean.text });
  }
  return { sent, withheld, removed, chars: sent.reduce((sum, item) => sum + item.text.length, 0) };
}
