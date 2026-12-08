import { createFileRoute, Link } from "@tanstack/react-router";
import { Construction } from "lucide-react";
import { MODULE_TITLES } from "@/components/layout/nav";

export const Route = createFileRoute("/_authenticated/modulos/$slug")({
  head: ({ params }) => ({
    meta: [{ title: `${MODULE_TITLES[params.slug] ?? "Módulo"} — Product Launch Hub` }],
  }),
  component: ModulePlaceholder,
});

function ModulePlaceholder() {
  const { slug } = Route.useParams();
  const title = MODULE_TITLES[slug];

  return (
    <div className="mx-auto mt-12 max-w-lg rounded-lg border bg-card p-8 text-center">
      <Construction className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <h1 className="mt-4 text-lg font-semibold">{title ?? "Módulo não encontrado"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {title ? "Em construção. Este módulo chega em uma das próximas fases." : "Este endereço não corresponde a nenhum módulo."}
      </p>
      <Link to="/visao-geral" className="mt-6 inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        Ir para a Visão geral
      </Link>
    </div>
  );
}
