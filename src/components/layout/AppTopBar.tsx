import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FlaskConical, KeyRound, LogOut, Menu, Plus, Search } from "lucide-react";
import { productsQueryOptions } from "@/lib/products";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useMe";
import { hasAnyRole } from "@/lib/me";
import { ROLE_LABELS } from "@/lib/domain";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "./Logo";

export interface AppTopBarProps {
  onToggleMenu: () => void;
}

export function AppTopBar({ onToggleMenu }: AppTopBarProps) {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [term, setTerm] = useState("");
  const canCreate = hasAnyRole(me, "gestao_produto", "diretoria");
  const hasDemo = (useQuery(productsQueryOptions).data ?? []).some((product) => product.is_demo);
  const initials = me.nome.trim().slice(0, 2).toUpperCase() || "??";

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const q = term.trim();
    void navigate({ to: "/produtos", search: q ? { q } : {} });
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 bg-topbar px-3 text-topbar-foreground md:px-4">
      <button
        type="button"
        onClick={onToggleMenu}
        aria-label="Alternar menu"
        className="rounded-md p-2 text-topbar-foreground transition-colors hover:bg-topbar-foreground/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <Link to="/visao-geral" className="flex min-w-0 items-center gap-2.5">
        <Logo />
        <span className="truncate text-sm font-semibold">Product Launch Hub</span>
        <span className="hidden text-topbar-muted lg:inline">|</span>
        <span className="hidden truncate text-sm text-topbar-muted lg:inline">Central de Produtos</span>
      </Link>

      <form onSubmit={handleSearch} role="search" className="relative ml-auto hidden w-full max-w-sm md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-topbar-muted" aria-hidden="true" />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          aria-label="Buscar produtos"
          placeholder="Buscar produtos"
          className="h-9 w-full rounded-md border border-topbar-foreground/15 bg-topbar-foreground/10 pl-9 pr-3 text-sm text-topbar-foreground placeholder:text-topbar-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        />
      </form>

      <div className="ml-auto flex items-center gap-2 md:ml-0">
        {hasDemo && (
          <span className="hidden h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-warning px-2.5 text-[11px] font-medium text-warning-foreground lg:inline-flex">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Dados demonstrativos
          </span>
        )}
        {canCreate && (
          <Link
            to="/produtos"
            search={{ novo: "1" }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-topbar-foreground"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Novo produto</span>
          </Link>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Menu da conta"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-topbar-foreground/15 text-xs font-semibold focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            {initials}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="space-y-0.5">
              <p className="truncate text-sm font-semibold">{me.nome}</p>
              <p className="truncate text-xs font-normal text-muted-foreground">{me.email}</p>
              <p className="text-xs font-normal text-muted-foreground">
                {me.roles.length > 0 ? me.roles.map((role) => ROLE_LABELS[role]).join(", ") : "Sem papel atribuído"} · C{me.clearance}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/seguranca">
                <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" />
                Segurança da conta
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleSignOut()}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
