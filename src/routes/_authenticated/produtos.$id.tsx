import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { productQueryOptions } from "@/lib/products";
import { CATEGORY_LABELS, formatDate, labelOf, PRIORITY_LABELS, STAGE_LABELS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { ClassificationBadge, DemoBadge, HealthBadge, PlainBadge } from "@/components/common/badges";
import { ProductFormDialog } from "@/components/products/ProductFormDialog";
import { ProductMembersCard } from "@/components/products/ProductMembersCard";

function Missing() {
  return (
    <div className="mx-auto mt-12 max-w-md rounded-lg border bg-card p-8 text-center">
      <h1 className="text-lg font-semibold">Produto não disponível</h1>
      <p className="mt-2 text-sm text-muted-foreground">O produto não existe ou está fora do seu nível de acesso.</p>
      <Link to="/produtos" className="mt-6 inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        Voltar para o portfólio
      </Link>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/produtos/$id")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQueryOptions(params.id));
    return { name: product.name };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.name ?? "Produto"} — Product Launch Hub` }, { name: "robots", content: "noindex" }],
  }),
  component: ProductPage,
  notFoundComponent: Missing,
  errorComponent: () => <p role="alert" className="rounded-lg border bg-card p-6 text-sm text-critical">Não foi possível carregar o produto.</p>,
});

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

function ProductPage() {
  const { id } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQueryOptions(id));
  const [editing, setEditing] = useState(false);
  // Asked to the database so the button matches the rule that will judge the save.
  const canEdit = useQuery({
    queryKey: ["products", id, "can-edit"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("can_edit_product", { _product_id: id });
      if (error) throw new Error(error.message);
      return data === true;
    },
  });

  return (
    <>
      <Link to="/produtos" className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Portfólio de produtos
      </Link>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{product.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <ClassificationBadge level={product.classification} />
            <PlainBadge>{labelOf(STAGE_LABELS, product.lifecycle_stage)}</PlainBadge>
            <HealthBadge value={product.health} />
            {product.is_demo && <DemoBadge />}
          </div>
        </div>
        {canEdit.data && (
          <Button variant="outline" onClick={() => setEditing(true)} className="shrink-0">
            <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Editar
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg border bg-card p-5 lg:col-span-2" aria-labelledby="summary-title">
          <h2 id="summary-title" className="text-sm font-semibold">Resumo</h2>
          <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">{product.summary || "Sem resumo cadastrado."}</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t pt-4 md:grid-cols-3">
            <Info label="Categoria">{labelOf(CATEGORY_LABELS, product.category)}</Info>
            <Info label="Unidade de negócio">{product.business_units?.name ?? "—"}</Info>
            <Info label="Prioridade estratégica">{labelOf(PRIORITY_LABELS, product.priority)}</Info>
            <Info label="Responsável">{product.owner_display ?? "—"}</Info>
            <Info label="Sponsor executivo">{product.sponsor_display ?? "—"}</Info>
            <Info label="Data de lançamento">{formatDate(product.launch_date)}</Info>
          </dl>
        </section>
        <ProductMembersCard productId={product.id} />
      </div>

      <ProductFormDialog open={editing} onOpenChange={setEditing} product={product} />
    </>
  );
}
