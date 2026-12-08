import {
  LayoutDashboard, Package, CalendarDays, Map, ListChecks, ShieldAlert, Gavel, Users, Rocket,
  FileBarChart, Gauge, Compass, Telescope, Calculator, Tags, Megaphone, Share2, FolderLock,
  History, Settings, KeyRound, type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/lib/domain";

export type NavTarget =
  | { kind: "route"; to: "/produtos" | "/administracao" | "/seguranca" }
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

const mod = (title: string, icon: LucideIcon, slug: string): NavItem => ({
  title,
  icon,
  target: { kind: "module", slug },
});

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Portfólio",
    items: [
      mod("Visão geral", LayoutDashboard, "visao-geral"),
      { title: "Produtos", icon: Package, target: { kind: "route", to: "/produtos" } },
      mod("Calendário", CalendarDays, "calendario"),
      mod("Roadmap consolidado", Map, "roadmap"),
      mod("Plano de atividades", ListChecks, "atividades"),
    ],
  },
  {
    label: "Governança",
    items: [
      mod("Riscos e dependências", ShieldAlert, "riscos"),
      mod("Decisões estratégicas", Gavel, "decisoes"),
      mod("Stakeholders", Users, "stakeholders"),
      mod("Launch Readiness", Rocket, "launch-readiness"),
      mod("Status Report", FileBarChart, "status-report"),
      mod("Indicadores", Gauge, "indicadores"),
      mod("Histórico", History, "historico"),
    ],
  },
  {
    label: "Estratégia e comercial",
    items: [
      mod("Estratégia e visão", Compass, "estrategia"),
      mod("Discovery e mercado", Telescope, "discovery"),
      mod("Modelagem comercial", Calculator, "modelagem-comercial"),
      mod("Precificação", Tags, "precificacao"),
      mod("Go-to-Market", Megaphone, "go-to-market"),
      mod("Conexões e oportunidades", Share2, "conexoes"),
      mod("Documentação", FolderLock, "documentacao"),
    ],
  },
  {
    label: "Sistema",
    items: [
      {
        title: "Administração",
        icon: Settings,
        target: { kind: "route", to: "/administracao" },
        roles: ["superadmin"],
      },
      { title: "Segurança da conta", icon: KeyRound, target: { kind: "route", to: "/seguranca" } },
    ],
  },
];

export const MODULE_TITLES: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items).flatMap((item) =>
    item.target.kind === "module" ? [[item.target.slug, item.title]] : [],
  ),
);
