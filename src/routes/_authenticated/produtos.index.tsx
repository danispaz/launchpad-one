import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { productsQueryOptions } from "@/lib/products";
import { parsePortfolioSearch, type PortfolioFilterKey } from "@/lib/portfolio-filters";
import { hasAnyRole } from "@/lib/me";
import { useMe } from "@/hooks/useMe";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { PortfolioTable } from "@/components/products/PortfolioTable";
import { ProductFormDialog } from "@/components/products/ProductFormDialog";

export const Route = createFileRoute("/_authenticated/produtos/")({
  validateSearch: parsePortfolioSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  head: () => ({
    meta: [
      { title: "Portfólio de produtos — Product Launch Hub" },
      { name: "description", content: "Portfólio de produtos visível conforme o seu nível de acesso e as suas associações." },
    ],
  }),
  component: ProductsPage,
  errorComponent: () => <p role="alert" className="rounded-lg border bg-card p-6 text-sm text-critical">Não foi possível carregar os produtos.</p>,
  notFoundComponent: () => <p className="rounded-lg border bg-card p-6 text-sm">Página não encontrada.</p>,
});

function ProductsPage() {
  const me = useMe();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const canCreate = hasAnyRole(me, "gestao_produto", "diretoria");

  const setFilter = (key: PortfolioFilterKey, value: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, [key]: value || undefined }), replace: true });
  const clearFilters = () => void navigate({ to: ".", search: {}, replace: true });
  const closeDialog = () => void navigate({ to: ".", search: (prev) => ({ ...prev, novo: undefined }), replace: true });

  return (
    <>
      <PageHeader
        title="Portfólio de produtos"
        description={`${products.length} ${products.length === 1 ? "produto" : "produtos"} dentro do seu nível de acesso e das suas associações`}
        actions={
          canCreate ? (
            <Button asChild>
              <Link to="/produtos" search={(prev) => ({ ...prev, novo: "1" })}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Novo produto
              </Link>
            </Button>
          ) : undefined
        }
      />
      <PortfolioTable products={products} search={search} onFilterChange={setFilter} onClear={clearFilters} />
      <ProductFormDialog open={search.novo === "1" && canCreate} onOpenChange={(open) => !open && closeDialog()} />
    </>
  );
}
