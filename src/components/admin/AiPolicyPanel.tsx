import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMe } from "@/hooks/useMe";
import { aiPolicyQueryOptions, saveAiPolicy } from "@/lib/admin";
import { AI_FIELD_OPTIONS, AI_PROVIDERS, revokedPolicy, type AiPolicy, type AiProvider } from "@/lib/ai-policy";
import { CLASSIFICATIONS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Field, NativeSelect } from "@/components/common/fields";
import { AiPolicyProducts } from "@/components/admin/AiPolicyProducts";
import { AiProcessingHistory } from "@/components/admin/AiProcessingHistory";

const LEVEL_RULES: Record<number, string> = {
  0: "Permitido para informações aprovadas para divulgação.",
  1: "Somente com autorização corporativa registrada.",
  2: "Bloqueado por padrão; exige também autorização específica por produto.",
  3: "Nunca enviado a serviços externos de IA.",
  4: "Nunca enviado a serviços externos de IA.",
};

export function AiPolicyPanel() {
  const policy = useQuery(aiPolicyQueryOptions);
  if (policy.isPending) return <div className="p-4"><Skeleton className="h-40 w-full" /></div>;
  if (policy.isError) return <p role="alert" className="p-4 text-sm text-critical">Não foi possível carregar a política de IA.</p>;
  // Remounted whenever the saved policy changes, so the form never shows a stale copy.
  return <AiPolicyForm key={JSON.stringify(policy.data)} saved={policy.data} />;
}

function AiPolicyForm({ saved }: { saved: AiPolicy }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const save = useMutation({
    mutationFn: saveAiPolicy,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "ai-policy"] });
      toast.success("Política de IA salva");
    },
    onError: (error) => toast.error(error.message),
  });
  const set = (patch: Partial<AiPolicy>) => setDraft((current) => ({ ...current, ...patch }));
  const levelOn = (level: number) => (level === 0 ? draft.levels[0] : level === 1 ? draft.levels[1] : level === 2 ? draft.levels[2] : false);
  const setLevel = (level: number, on: boolean) => set({ levels: { ...draft.levels, [level]: on } });
  const toggleField = (key: string, on: boolean) => set({ fields: on ? [...draft.fields, key] : draft.fields.filter((item) => item !== key) });

  return (
    <div className="space-y-6 p-4">
      <section aria-labelledby="ai-status" className="space-y-3">
        <h2 id="ai-status" className="text-sm font-semibold">Autorização e provedor</h2>
        <p className="text-sm text-muted-foreground">
          Sem autorização corporativa, a análise usa somente o motor de regras interno. A IA só pode ser testada com produtos fictícios (C0 e C1).
          O motor de regras continua analisando todos os produtos a que cada pessoa tem acesso, com ou sem IA.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <Field label="Provedor de IA autorizado" htmlFor="ai-provider">
            <NativeSelect id="ai-provider" value={draft.provider} onChange={(event) => set({ provider: event.target.value as AiProvider })}>
              {Object.entries(AI_PROVIDERS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Limite de envios por dia" htmlFor="ai-daily">
            <Input id="ai-daily" type="number" min={0} max={10000} value={draft.dailyLimit} onChange={(event) => set({ dailyLimit: Math.max(0, Number(event.target.value) || 0) })} />
          </Field>
          <Field label="Limite de custo por mês (US$)" htmlFor="ai-cost">
            <Input id="ai-cost" type="number" min={0} value={draft.monthlyCostLimitUsd} onChange={(event) => set({ monthlyCostLimitUsd: Math.max(0, Number(event.target.value) || 0) })} />
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={draft.authorized} onCheckedChange={(on) => set({ authorized: on, authorizedBy: on ? me.nome : "", authorizedAt: on ? new Date().toISOString() : "" })} aria-label="Autorização corporativa registrada" />
          <span>Autorização corporativa registrada{draft.authorized && draft.authorizedBy ? ` por ${draft.authorizedBy} em ${new Date(draft.authorizedAt).toLocaleDateString("pt-BR")}` : ""}</span>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={draft.testWithDemo} onCheckedChange={(on) => set({ testWithDemo: on })} aria-label="Permitir testes com dados fictícios" />
          <span>Permitir testes com dados fictícios enquanto não houver autorização</span>
        </label>
      </section>

      <section aria-labelledby="ai-levels" className="space-y-2">
        <h2 id="ai-levels" className="text-sm font-semibold">Níveis de confidencialidade</h2>
        <ul className="divide-y rounded-md border">
          {CLASSIFICATIONS.map((item) => (
            <li key={item.level} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.code} · {item.label}</p>
                <p className="text-xs text-muted-foreground">{LEVEL_RULES[item.level]}</p>
              </div>
              {item.level >= 3
                ? <span className="shrink-0 text-xs font-medium text-muted-foreground">Bloqueado</span>
                : <Switch className="shrink-0" checked={levelOn(item.level)} onCheckedChange={(on) => setLevel(item.level, on)} aria-label={`Permitir IA em ${item.code}`} />}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ai-fields" className="space-y-2">
        <h2 id="ai-fields" className="text-sm font-semibold">Campos autorizados para processamento</h2>
        <p className="text-xs text-muted-foreground">
          Preços, custos, margens, modelo de receita e contratos nunca são enviados. Antes de qualquer envio, nomes de pessoas, e-mails, telefones, CNPJ/CPF, contratos, credenciais, valores e percentuais são removidos do texto.
        </p>
        <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 md:grid-cols-2 lg:grid-cols-3">
          {AI_FIELD_OPTIONS.map((field) => (
            <label key={field.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={draft.fields.includes(field.key)} onChange={(event) => toggleField(field.key, event.target.checked)} />
              <span className="min-w-0 truncate">{field.label}</span>
            </label>
          ))}
        </div>
      </section>

      <AiPolicyProducts policy={draft} onChange={(products) => set({ products })} />

      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>{save.isPending ? "Salvando..." : "Salvar política"}</Button>
        <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate(revokedPolicy(saved))}>Revogar todas as autorizações</Button>
        {dirty && <span className="text-xs text-muted-foreground">Há alterações não salvas.</span>}
      </div>

      <AiProcessingHistory />
    </div>
  );
}
