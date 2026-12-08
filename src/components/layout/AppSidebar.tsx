import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useMe } from "@/hooks/useMe";
import { NAV_GROUPS, type NavItem } from "./nav";

export interface AppSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onNavigate: () => void;
}

const itemClass =
  "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
const activeClass = "bg-sidebar-accent font-semibold text-sidebar-accent-foreground";

function SidebarLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate: () => void }) {
  const Icon = item.icon;
  const content = (
    <>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={cn("truncate", collapsed && "md:sr-only")}>{item.title}</span>
    </>
  );
  const shared = { className: itemClass, activeProps: { className: activeClass }, onClick: onNavigate, title: item.title };
  if (item.target.kind === "route") {
    return (
      <Link to={item.target.to} {...shared}>
        {content}
      </Link>
    );
  }
  return (
    <Link to="/modulos/$slug" params={{ slug: item.target.slug }} {...shared}>
      {content}
    </Link>
  );
}

export function AppSidebar({ collapsed, mobileOpen, onNavigate }: AppSidebarProps) {
  const me = useMe();
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.some((role) => me.roles.includes(role))),
  })).filter((group) => group.items.length > 0);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 top-14 z-30 w-64 overflow-y-auto border-r border-sidebar-border bg-sidebar transition-transform md:static md:translate-x-0 md:transition-[width]",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed ? "md:w-16" : "md:w-64",
      )}
    >
      <nav aria-label="Navegação principal" className="flex flex-col gap-4 p-3">
        {groups.map((group) => (
          <div key={group.label}>
            <p
              className={cn(
                "px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground",
                collapsed && "md:sr-only",
              )}
            >
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <li key={item.title}>
                  <SidebarLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
