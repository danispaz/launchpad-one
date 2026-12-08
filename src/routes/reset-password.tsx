import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/common/fields";
import { AuthCard } from "@/components/auth/AuthCard";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Product Launch Hub" },
      { name: "description", content: "Defina uma nova senha para a sua conta." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

const schema = z
  .object({
    password: z.string().min(10, "Use ao menos 10 caracteres").max(72),
    confirm: z.string(),
  })
  .refine((values) => values.password === values.confirm, { path: ["confirm"], message: "As senhas não coincidem" });
type Values = z.infer<typeof schema>;

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });

  // The recovery link signs the person in; only then can the password be changed.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      if (current.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(values: Values) {
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password: values.password });
    if (updateError) return setError("Não foi possível redefinir a senha. Solicite um novo link.");
    void navigate({ to: "/visao-geral", replace: true });
  }

  return (
    <AuthCard title="Redefinir senha" description="Escolha uma nova senha para a sua conta.">
      {!ready ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Abra esta página pelo link enviado ao seu e-mail. Se o link expirou, solicite outro.</p>
          <Link to="/auth" className="text-xs font-medium text-primary underline-offset-2 hover:underline">Voltar para entrar</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Nova senha" htmlFor="rp-password" error={formState.errors.password?.message}>
            <Input id="rp-password" type="password" autoComplete="new-password" {...register("password")} />
          </Field>
          <Field label="Confirmar senha" htmlFor="rp-confirm" error={formState.errors.confirm?.message}>
            <Input id="rp-confirm" type="password" autoComplete="new-password" {...register("confirm")} />
          </Field>
          {error && <p role="alert" className="text-sm text-critical">{error}</p>}
          <Button type="submit" className="w-full" disabled={formState.isSubmitting}>Salvar nova senha</Button>
        </form>
      )}
    </AuthCard>
  );
}
