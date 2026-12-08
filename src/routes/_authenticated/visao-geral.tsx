import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Info, Plus } from "lucide-react";
import { productsQueryOptions, type ProductWithUnit } from "@/lib/products";
import { parsePortfolioSearch, type PortfolioFilterKey } from "@/lib/portfolio-filters";
import { formatDate, HEALTH_LABELS, STAGE_LABELS } from "@/lib/domain";
import { hasAnyRole } from "@/lib/me";
import { useMe } from "@/hooks/useMe";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { HealthBadge } from "@/components/common/badges";
import { Donut } from "@/components/common/Donut";
import { PortfolioTable, ProductMark } from "@/components/products/PortfolioTable";

export const Route = createFileRoute("/_authenticated/visao-geral")({
  validateSearch: parsePortfolioSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  head: () => ({
    meta: [
      { title: "Visão geral do portfólio — Product Launch Hub" },
      { name: "description", content: "Produtos por estágio, próximos lançamentos e saúde do portfólio, conforme o seu nível de acesso." },
    ],
  }),
  component: OverviewPage,
  errorComponent: () => <p role="alert" className="rounded-lg border bg-card p-6 text-sm text-critical">Não foi possível carregar a visão geral.</p>,
  notFoundComponent: () => <p className="rounded-lg border bg-card p-6 text-sm">Página não encontrada.</p>,
});

const DAY = 86_400_000;
const daysUntil = (date: string) => Math.ceil((new Date(`${date}T00:00:00`).getTime() - Date.now()) / DAY);

function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <h2 className="text-sm font-semibold">{children}</h2>
      {count !== undefined && <span className="text-xs text-muted-foreground">{count}</span>}
    </div>
  );
}

function ComingSoon({ module }: { module: string }) {
  return <p className="rounded-lg border bg-card p-5 text-center text-xs text-muted-foreground">Disponível quando o módulo {module} for liberado.</p>;
}

function OverviewPage() {
  const me = useMe();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const canCreate = hasAnyRole(me, "gestao_produto", "diretoria");

  const setFilter = (key: PortfolioFilterKey, value: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, [key]: value || undefined }), replace: true });
  const clearFilters = () => void navigate({ to: ".", search: {}, replace: true });

  const byStage = Object.entries(STAGE_LABELS).map(([key, label]) => ({ key, label, list: products.filter((p) => p.lifecycle_stage === key) }));
  const critical = products.filter((p) => p.health === "critico");
  const upcoming = products
    .filter((p): p is ProductWithUnit & { launch_date: string } => p.launch_date !== null && daysUntil(p.launch_date) >= 0 && p.lifecycle_stage !== "lancado" && p.lifecycle_stage !== "em_evolucao")
    .sort((a, b) => a.launch_date.localeCompare(b.launch_date));
  const names = (list: ProductWithUnit[]) => list.map((p) => p.short_name || p.name).join(", ") || "—";

  return (
    <>
      <PageHeader
        title="Visão geral do portfólio"
        description={`${products.length} ${products.length === 1 ? "produto visível" : "produtos visíveis"} para o seu nível de acesso`}
        actions={
          canCreate ? (
            <Button asChild>
              <Link to="/produtos" search={{ novo: "1" }}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Novo produto
              </Link>
            </Button>
          ) : undefined
        }
      />

      {products.some((p) => p.is_demo) && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border bg-primary-soft p-3 text-xs text-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          Produtos marcados como DEMO usam dados demonstrativos e fictícios.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
        {byStage.map(({ key, label, list }) => {
          const selected = search.stage === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter("stage", selected ? "" : key)}
              className={cn(
                "min-w-0 rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                selected && "border-primary bg-primary-soft",
              )}
            >
              <span className="block truncate text-xs text-muted-foreground">{label}</span>
              <span className="mt-1 block text-2xl font-bold tabular-nums">{list.length}</span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{names(list)}</span>
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={search.health === "critico"}
          onClick={() => setFilter("health", search.health === "critico" ? "" : "critico")}
          className={cn(
            "min-w-0 rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
            search.health === "critico" && "border-primary bg-primary-soft",
          )}
        >
          <span className="block truncate text-xs text-muted-foreground">Saúde crítica</span>
          <span className={cn("mt-1 block text-2xl font-bold tabular-nums", critical.length > 0 && "text-critical")}>{critical.length}</span>
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{names(critical)}</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section>
          <SectionTitle count={upcoming.length}>Próximos lançamentos</SectionTitle>
          {upcoming.length === 0 ? (
            <p className="rounded-lg border bg-card p-5 text-center text-xs text-muted-foreground">Nenhum lançamento previsto.</p>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {upcoming.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link to="/produtos/$id" params={{ id: p.id }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2.5 hover:bg-accent/60">
                    <ProductMark product={p} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium">{p.name}</span>
                      <span className="block text-xs text-muted-foreground">{formatDate(p.launch_date)} · em {daysUntil(p.launch_date)} dias</span>
                    </span>
                    <HealthBadge value={p.health} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <SectionTitle>Decisões aguardando aprovação</SectionTitle>
          <ComingSoon module="Decisões estratégicas" />
        </section>
        <section>
          <SectionTitle>Atividades críticas atrasadas</SectionTitle>
          <ComingSoon module="Plano de atividades" />
        </section>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section>
          <SectionTitle>Distribuição por estágio</SectionTitle>
          <div className="rounded-lg border bg-card p-5">
            <Donut segments={byStage.map(({ label, list }) => ({ label, value: list.length }))} centerLabel="produtos" />
          </div>
        </section>
        <section>
          <SectionTitle>Saúde do portfólio</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(HEALTH_LABELS).map(([key, label]) => {
              const count = products.filter((p) => p.health === key).length;
              return (
                <div key={key} className="rounded-lg border bg-card p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className={cn("mt-1 text-3xl font-bold tabular-nums", key === "critico" && count > 0 && "text-critical")}>{count}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="mt-5">
        <SectionTitle>Portfólio</SectionTitle>
        <PortfolioTable products={products} search={search} onFilterChange={setFilter} onClear={clearFilters} />
      </section>
    </>
  );
}
