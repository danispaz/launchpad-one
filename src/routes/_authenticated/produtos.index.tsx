import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { productsQueryOptions, type ProductWithUnit } from "@/lib/products";
import { CATEGORY_LABELS, formatDate, labelOf, PRIORITY_LABELS, STAGE_LABELS } from "@/lib/domain";
import { hasAnyRole } from "@/lib/me";
import { useMe } from "@/hooks/useMe";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { ClassificationBadge, DemoBadge, HealthBadge, PlainBadge } from "@/components/common/badges";
import { ProductFormDialog } from "@/components/products/ProductFormDialog";

interface ProductsSearch {
  q?: string;
  novo?: string;
}

export const Route = createFileRoute("/_authenticated/produtos/")({
  validateSearch: (search: Record<string, unknown>): ProductsSearch => ({
    ...(typeof search["q"] === "string" && search["q"] ? { q: search["q"] } : {}),
    ...(search["novo"] === "1" || search["novo"] === 1 ? { novo: "1" } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Produtos — Product Launch Hub" },
      { name: "description", content: "Portfólio de produtos visível conforme o seu nível de acesso e as suas associações." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: ProductsPage,
  errorComponent: () => <p role="alert" className="rounded-lg border bg-card p-6 text-sm text-critical">Não foi possível carregar os produtos.</p>,
  notFoundComponent: () => <p className="rounded-lg border bg-card p-6 text-sm">Página não encontrada.</p>,
});

function Kpi({ label, value, critical }: { label: string; value: number; critical?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-3xl font-bold tabular-nums", critical && value > 0 && "text-critical")}>{value}</p>
    </div>
  );
}

function daysUntil(date: string | null): number | null {
  if (!date) return null;
  return Math.ceil((new Date(`${date}T00:00:00`).getTime() - Date.now()) / 86_400_000);
}

function ProductsPage() {
  const me = useMe();
  const navigate = useNavigate({ from: Route.fullPath });
  const search = Route.useSearch();
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const [editing, setEditing] = useState<ProductWithUnit | undefined>(undefined);
  const canCreate = hasAnyRole(me, "gestao_produto", "diretoria");
  const creating = search.novo === "1" && canCreate;

  const term = (search.q ?? "").toLocaleLowerCase("pt-BR");
  const visible = term
    ? products.filter((p) => [p.name, p.summary, p.owner_display ?? "", p.business_units?.name ?? ""].some((text) => text.toLocaleLowerCase("pt-BR").includes(term)))
    : products;
  const upcoming = products.filter((p) => {
    const days = daysUntil(p.launch_date);
    return days !== null && days >= 0 && days <= 60;
  }).length;
  const hasDemo = products.some((p) => p.is_demo);

  const closeDialog = () => {
    setEditing(undefined);
    if (search.novo) void navigate({ to: ".", search: (prev) => ({ ...(prev.q ? { q: prev.q } : {}) }), replace: true });
  };

  return (
    <>
      <PageHeader
        title="Produtos"
        description="Você vê apenas os produtos dentro do seu nível de acesso e das suas associações."
        actions={
          canCreate ? (
            <Button asChild>
              <Link to="/produtos" search={{ ...(search.q ? { q: search.q } : {}), novo: "1" }}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Novo produto
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Produtos visíveis" value={products.length} />
        <Kpi label="Lançamentos em até 60 dias" value={upcoming} />
        <Kpi label="Lançados ou em evolução" value={products.filter((p) => p.lifecycle_stage === "lancado" || p.lifecycle_stage === "em_evolucao").length} />
        <Kpi label="Saúde crítica" value={products.filter((p) => p.health === "critico").length} critical />
      </div>

      <section className="mt-4 rounded-lg border bg-card" aria-label="Lista de produtos">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Portfólio</h2>
          {hasDemo && <DemoBadge />}
          {search.q && (
            <span className="ml-auto text-xs text-muted-foreground">
              Busca: “{search.q}” ·{" "}
              <Link to="/produtos" className="font-medium text-primary underline-offset-2 hover:underline">limpar</Link>
            </span>
          )}
        </div>
        {visible.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {products.length === 0 ? "Nenhum produto disponível para o seu acesso." : "Nenhum produto corresponde à busca."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead>Estágio</TableHead>
                  <TableHead>Saúde</TableHead>
                  <TableHead>Prioridade</TableHead>
                  <TableHead>Lançamento</TableHead>
                  <TableHead>Classificação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="min-w-56 py-2.5">
                      <Link to="/produtos/$id" params={{ id: p.id }} className="font-medium text-foreground underline-offset-2 hover:text-primary hover:underline">
                        {p.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{p.business_units?.name ?? "Sem unidade"}</p>
                    </TableCell>
                    <TableCell>{labelOf(CATEGORY_LABELS, p.category)}</TableCell>
                    <TableCell className="whitespace-nowrap">{p.owner_display ?? "—"}</TableCell>
                    <TableCell><PlainBadge>{labelOf(STAGE_LABELS, p.lifecycle_stage)}</PlainBadge></TableCell>
                    <TableCell><HealthBadge value={p.health} /></TableCell>
                    <TableCell>{labelOf(PRIORITY_LABELS, p.priority)}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatDate(p.launch_date)}</TableCell>
                    <TableCell><ClassificationBadge level={p.classification} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <ProductFormDialog open={creating || editing !== undefined} onOpenChange={(open) => !open && closeDialog()} {...(editing ? { product: editing } : {})} />
    </>
  );
}
