import { useQuery } from "@tanstack/react-query";
import { aiProductsQueryOptions } from "@/lib/admin";
import { aiDecision, type AiPolicy } from "@/lib/ai-policy";
import { Skeleton } from "@/components/ui/skeleton";
import { ClassificationBadge, DemoBadge } from "@/components/common/badges";
import { NativeSelect } from "@/components/common/fields";

export interface AiPolicyProductsProps {
  policy: AiPolicy;
  onChange: (products: Record<string, boolean>) => void;
}

/** Per-product switch. "Padrão" follows the level rules; a C2 product needs "Autorizado" to be sent. */
export function AiPolicyProducts({ policy, onChange }: AiPolicyProductsProps) {
  const products = useQuery(aiProductsQueryOptions);
  const choose = (id: string, value: string) => {
    const next = { ...policy.products };
    if (value === "padrao") delete next[id];
    else next[id] = value === "autorizado";
    onChange(next);
  };

  return (
    <section aria-labelledby="ai-products" className="space-y-2">
      <h2 id="ai-products" className="text-sm font-semibold">Produtos</h2>
      {products.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : products.isError ? (
        <p role="alert" className="text-sm text-critical">Não foi possível carregar os produtos.</p>
      ) : products.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum produto visível para a sua conta.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {products.data.map((product) => {
            const decision = aiDecision(policy, { id: product.id, classification: product.classification, isDemo: product.is_demo });
            const setting = policy.products[product.id];
            return (
              <li key={product.id} className="grid grid-cols-1 items-center gap-2 px-3 py-2 md:grid-cols-[minmax(0,1fr)_auto_10rem]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-muted-foreground">{decision.allowed ? `IA permitida: ${decision.reason}` : `IA bloqueada: ${decision.reason}`}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {product.is_demo && <DemoBadge />}
                  <ClassificationBadge level={product.classification} />
                </div>
                <NativeSelect aria-label={`IA para ${product.name}`} disabled={product.classification >= 3} value={setting === undefined ? "padrao" : setting ? "autorizado" : "desativado"} onChange={(event) => choose(product.id, event.target.value)}>
                  <option value="padrao">Padrão do nível</option>
                  <option value="autorizado">Autorizado</option>
                  <option value="desativado">Desativado</option>
                </NativeSelect>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
