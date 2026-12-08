import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type ProductRow = Database["public"]["Tables"]["products"]["Row"];

export const ROLE_LABELS: Record<AppRole, string> = {
  superadmin: "Superadmin",
  diretoria: "Diretoria",
  gestao_produto: "Gestão de produto",
  gestor_departamento: "Gestor de departamento",
  colaborador: "Colaborador",
  observador: "Observador",
  convidado_externo: "Convidado externo",
};
export const ROLES = Object.keys(ROLE_LABELS) as AppRole[];

export const CLASSIFICATIONS = [
  { level: 0, code: "C0", label: "Compartilhável" },
  { level: 1, code: "C1", label: "Uso interno" },
  { level: 2, code: "C2", label: "Restrito" },
  { level: 3, code: "C3", label: "Confidencial" },
  { level: 4, code: "C4", label: "Estritamente confidencial" },
] as const;

export function classificationLabel(level: number): string {
  const item = CLASSIFICATIONS.find((c) => c.level === level);
  return item ? `${item.code} · ${item.label}` : `C${level}`;
}

export const CATEGORY_LABELS = {
  tecnologia: "Tecnologia",
  consultoria: "Consultoria",
  contabilidade: "Contabilidade",
  tributario: "Tributário",
  juridico: "Jurídico",
  financeiro: "Financeiro",
} as const;

export const STAGE_LABELS = {
  estruturacao: "Estruturação",
  discovery: "Discovery",
  desenvolvimento: "Desenvolvimento",
  preparacao_comercial: "Preparação comercial",
  pronto_para_lancamento: "Pronto para lançamento",
  lancado: "Lançado",
  em_evolucao: "Em evolução",
} as const;

export const HEALTH_LABELS = {
  no_prazo: "No prazo",
  atencao: "Atenção",
  critico: "Crítico",
} as const;

export const PRIORITY_LABELS = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  critica: "Crítica",
} as const;

export const MEMBER_ROLE_LABELS = {
  responsavel: "Responsável",
  editor: "Editor",
  leitor: "Leitor",
} as const;

export type Category = keyof typeof CATEGORY_LABELS;
export type Stage = keyof typeof STAGE_LABELS;
export type Health = keyof typeof HEALTH_LABELS;
export type Priority = keyof typeof PRIORITY_LABELS;
export type MemberRole = keyof typeof MEMBER_ROLE_LABELS;

/** Label lookup that tolerates a value the screen does not know yet. */
export function labelOf(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return "—";
  return map[value] ?? value;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}
