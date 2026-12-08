import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field } from "@/components/common/fields";
import { PageHeader } from "@/components/common/PageHeader";

export const Route = createFileRoute("/_authenticated/_shell/seguranca")({
  head: () => ({
    meta: [
      { title: "Segurança da conta — Product Launch Hub" },
      { name: "description", content: "Ative a verificação em duas etapas com um aplicativo autenticador." },
    ],
  }),
  component: SecurityPage,
});

interface Enrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

const factorsKey = ["mfa-factors"];

function SecurityPage() {
  const queryClient = useQueryClient();
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");

  const factors = useQuery({
    queryKey: factorsKey,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw new Error(error.message);
      return data.all.filter((factor) => factor.factor_type === "totp");
    },
  });
  const active = (factors.data ?? []).filter((factor) => factor.status === "verified");

  const start = useMutation({
    mutationFn: async (): Promise<Enrollment> => {
      // Abandoned attempts would block a new enrollment, so they are cleared first.
      for (const stale of (factors.data ?? []).filter((factor) => factor.status !== "verified")) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Autenticador ${new Date().toISOString().slice(0, 19)}` });
      if (error) throw new Error(error.message);
      return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
    },
    onSuccess: (data) => {
      setCode("");
      setEnrollment(data);
    },
    onError: () => toast.error("Não foi possível iniciar a ativação", { description: "A verificação em duas etapas pode não estar disponível neste ambiente." }),
  });

  const verify = useMutation({
    mutationFn: async () => {
      if (!enrollment) throw new Error("Sem ativação em andamento");
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.factorId, code });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setEnrollment(null);
      await queryClient.invalidateQueries({ queryKey: factorsKey });
      toast.success("Verificação em duas etapas ativada");
    },
    onError: () => toast.error("Código inválido ou expirado"),
  });

  const remove = useMutation({
    mutationFn: async (factorId: string) => {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: factorsKey });
      toast.success("Autenticador removido");
    },
    onError: () => toast.error("Não foi possível remover o autenticador"),
  });

  return (
    <div className="max-w-2xl">
      <PageHeader title="Segurança da conta" description="A verificação em duas etapas pede um código do seu aplicativo autenticador a cada entrada." />
      <section className="rounded-lg border bg-card p-5" aria-labelledby="mfa-title">
        <h2 id="mfa-title" className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          Verificação em duas etapas (TOTP)
        </h2>

        {factors.isPending ? (
          <Skeleton className="mt-4 h-16 w-full" />
        ) : factors.isError ? (
          <p role="alert" className="mt-4 text-sm text-critical">Não foi possível consultar os autenticadores.</p>
        ) : active.length > 0 ? (
          <ul className="mt-4 divide-y">
            {active.map((factor) => (
              <li key={factor.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">Autenticador ativo</p>
                  <p className="text-xs text-muted-foreground">Ativado em {formatDate(factor.created_at)}</p>
                </div>
                <Button variant="outline" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(factor.id)}>Remover</Button>
              </li>
            ))}
          </ul>
        ) : enrollment ? (
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              verify.mutate();
            }}
          >
            <p className="text-sm text-muted-foreground">1. Leia o QR code no aplicativo autenticador. 2. Digite o código de 6 dígitos gerado.</p>
            <img src={enrollment.qrCode} alt="QR code para o aplicativo autenticador" width={176} height={176} className="rounded-md border bg-card p-2" />
            <p className="break-all text-xs text-muted-foreground">Chave manual: <span className="font-mono text-foreground">{enrollment.secret}</span></p>
            <Field label="Código de verificação" htmlFor="mfa-code">
              <Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} className="max-w-40" />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={code.length !== 6 || verify.isPending}>Ativar</Button>
              <Button type="button" variant="outline" onClick={() => setEnrollment(null)}>Cancelar</Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">Nenhum autenticador ativo nesta conta.</p>
            <Button disabled={start.isPending} onClick={() => start.mutate()}>{start.isPending ? "Preparando..." : "Ativar verificação em duas etapas"}</Button>
          </div>
        )}
      </section>
    </div>
  );
}
