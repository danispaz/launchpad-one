import { ArrowLeft, KeyRound, Settings, type LucideIcon } from "lucide-react";
import type { AppRole } from "@/lib/domain";

export interface NavItem {
  title: string;
  icon: LucideIcon;
  to: "/hub" | "/administracao" | "/seguranca";
  /** When set, the item is offered only to these roles. The database still decides access. */
  roles?: AppRole[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

// Menu of the account and administration area. The product screens have their own menu inside the hub.
export const NAV_GROUPS: NavGroup[] = [
  { label: "Central", items: [{ title: "Voltar à Central", icon: ArrowLeft, to: "/hub" }] },
  {
    label: "Conta e acessos",
    items: [
      { title: "Usuários e acessos", icon: Settings, to: "/administracao", roles: ["superadmin"] },
      { title: "Segurança da conta", icon: KeyRound, to: "/seguranca" },
    ],
  },
];
