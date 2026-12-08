import {
  LayoutDashboard, Boxes, CalendarDays, GanttChart, FileBarChart, Compass, SearchCheck, Briefcase,
  Calculator, Network, Rocket, ListChecks, ShieldCheck, TrendingUp, AlertTriangle, Gavel, Users,
  FolderOpen, History, Contact, Settings, KeyRound, type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/lib/domain";

export type NavTarget =
  | { kind: "route"; to: "/visao-geral" | "/produtos" | "/administracao" | "/seguranca" }
  | { kind: "module"; slug: string };

export interface NavItem {
  title: string;
  icon: LucideIcon;
  target: NavTarget;
  /** When set, the item is offered only to these roles. The database still decides access. */
  roles?: AppRole[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const mod = (title: string, icon: LucideIcon, slug: string): NavItem => ({ title, icon, target: { kind: "module", slug } });

// Same groups, names and order as the approved reference.
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { title: "Visão geral", icon: LayoutDashboard, target: { kind: "route", to: "/visao-geral" } },
      { title: "Portfólio de produtos", icon: Boxes, target: { kind: "route", to: "/produtos" } },
      mod("Calendário de lançamentos", CalendarDays, "calendario"),
      mod("Roadmap consolidado", GanttChart, "roadmap"),
    ],
  },
  {
    label: "Gestão do produto",
    items: [
      mod("Status Report", FileBarChart, "status-report"),
      mod("Estratégia e visão", Compass, "estrategia"),
      mod("Discovery e mercado", SearchCheck, "discovery"),
      mod("Modelagem comercial", Briefcase, "modelagem-comercial"),
      mod("Precificação", Calculator, "precificacao"),
      mod("Conexões e oportunidades", Network, "conexoes"),
      mod("Go-to-Market", Rocket, "go-to-market"),
      mod("Plano de atividades", ListChecks, "atividades"),
      mod("Launch Readiness", ShieldCheck, "launch-readiness"),
      mod("Indicadores e resultados", TrendingUp, "indicadores"),
    ],
  },
  {
    label: "Governança",
    items: [
      mod("Riscos e dependências", AlertTriangle, "riscos"),
      mod("Decisões estratégicas", Gavel, "decisoes"),
      mod("Stakeholders", Users, "stakeholders"),
      mod("Documentação", FolderOpen, "documentacao"),
      mod("Histórico de atualizações", History, "historico"),
    ],
  },
  {
    label: "Configurações",
    items: [
      mod("Equipes e responsáveis", Contact, "equipes"),
      { title: "Usuários e acessos", icon: Settings, target: { kind: "route", to: "/administracao" }, roles: ["superadmin"] },
      { title: "Segurança da conta", icon: KeyRound, target: { kind: "route", to: "/seguranca" } },
    ],
  },
];

export const MODULE_TITLES: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items).flatMap((item) =>
    item.target.kind === "module" ? [[item.target.slug, item.title]] : [],
  ),
);
