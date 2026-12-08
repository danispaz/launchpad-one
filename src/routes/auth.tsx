import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/common/fields";
import { AuthCard } from "@/components/auth/AuthCard";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Product Launch Hub" },
      { name: "description", content: "Acesso restrito à Central de Produtos. Entre com o seu e-mail corporativo." },
      { property: "og:title", content: "Entrar — Product Launch Hub" },
      { property: "og:description", content: "Acesso restrito à Central de Produtos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "entrar" | "primeiro-acesso" | "recuperar" | "mfa";

const email = z.string().trim().toLowerCase().email("Informe um e-mail válido").max(255);
const schemas = {
  entrar: z.object({ email, password: z.string().min(1, "Informe a senha"), nome: z.string(), code: z.string() }),
  "primeiro-acesso": z.object({
    email,
    password: z.string().min(10, "Use ao menos 10 caracteres").max(72),
    nome: z.string().trim().min(2, "Informe o seu nome").max(120),
    code: z.string(),
  }),
  recuperar: z.object({ email, password: z.string(), nome: z.string(), code: z.string() }),
  mfa: z.object({ email: z.string(), password: z.string(), nome: z.string(), code: z.string().regex(/^\d{6}$/, "Informe os 6 dígitos") }),
} as const;
type Values = { email: string; password: string; nome: string; code: string };

const COPY: Record<Mode, { title: string; description: string; submit: string }> = {
  entrar: { title: "Entrar", description: "Acesso restrito a pessoas convidadas.", submit: "Entrar" },
  "primeiro-acesso": { title: "Primeiro acesso", description: "Crie a sua senha usando o e-mail que recebeu o convite.", submit: "Criar conta" },
  recuperar: { title: "Recuperar senha", description: "Enviaremos um link para redefinir a senha.", submit: "Enviar link" },
  mfa: { title: "Verificação em duas etapas", description: "Digite o código de 6 dígitos do seu aplicativo autenticador.", submit: "Verificar" },
};

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("entrar");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schemas[mode]), defaultValues: { email: "", password: "", nome: "", code: "" } });
  const { register, handleSubmit, formState } = form;

  /** After the password step: go in, or ask for the authenticator code when the account has one. */
  async function continueAfterPassword() {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      setMode("mfa");
      return;
    }
    void navigate({ to: "/visao-geral", replace: true });
  }

  // A visitor who already has a session skips the form (or lands on the second step).
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void continueAfterPassword();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function switchMode(next: Mode) {
    setError(null);
    setNotice(null);
    setMode(next);
  }

  async function onSubmit(values: Values) {
    setError(null);
    setNotice(null);
    if (mode === "entrar") {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: values.email, password: values.password });
      if (signInError) return setError("E-mail ou senha inválidos, ou e-mail ainda não confirmado.");
      return continueAfterPassword();
    }
    if (mode === "primeiro-acesso") {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: { emailRedirectTo: window.location.origin, data: { nome: values.nome } },
      });
      if (signUpError) return setError("Não foi possível criar a conta. Confirme se este e-mail recebeu um convite e use uma senha forte.");
      // Without e-mail confirmation the account is already signed in.
      if (signUpData.session) return continueAfterPassword();
      setNotice("Conta criada. Confirme o seu e-mail pelo link que enviamos e depois entre.");
      return setMode("entrar");
    }
    if (mode === "recuperar") {
      await supabase.auth.resetPasswordForEmail(values.email, { redirectTo: `${window.location.origin}/reset-password` });
      return setNotice("Se o e-mail tiver uma conta, o link de redefinição foi enviado.");
    }
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    const factor = factors?.totp.find((item) => item.status === "verified");
    if (factorsError || !factor) return setError("Nenhum autenticador ativo nesta conta.");
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: values.code });
    if (verifyError) return setError("Código inválido ou expirado.");
    void navigate({ to: "/visao-geral", replace: true });
  }

  async function cancelMfa() {
    await supabase.auth.signOut();
    switchMode("entrar");
  }

  const copy = COPY[mode];
  const e = formState.errors;
  const linkClass = "text-xs font-medium text-primary underline-offset-2 hover:underline";

  return (
    <AuthCard title={copy.title} description={copy.description}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {mode === "primeiro-acesso" && (
          <Field label="Nome" htmlFor="auth-nome" error={e.nome?.message}>
            <Input id="auth-nome" autoComplete="name" {...register("nome")} />
          </Field>
        )}
        {mode !== "mfa" && (
          <Field label="E-mail" htmlFor="auth-email" error={e.email?.message}>
            <Input id="auth-email" type="email" autoComplete="email" {...register("email")} />
          </Field>
        )}
        {(mode === "entrar" || mode === "primeiro-acesso") && (
          <Field label="Senha" htmlFor="auth-password" error={e.password?.message}>
            <Input id="auth-password" type="password" autoComplete={mode === "entrar" ? "current-password" : "new-password"} {...register("password")} />
          </Field>
        )}
        {mode === "mfa" && (
          <Field label="Código de verificação" htmlFor="auth-code" error={e.code?.message}>
            <Input id="auth-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} {...register("code")} />
          </Field>
        )}
        {error && <p role="alert" className="text-sm text-critical">{error}</p>}
        {notice && <p role="status" className="rounded-md bg-primary-soft p-3 text-sm text-foreground">{notice}</p>}
        <Button type="submit" className="w-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? "Aguarde..." : copy.submit}
        </Button>
      </form>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        {mode === "entrar" && (
          <>
            <button type="button" className={linkClass} onClick={() => switchMode("primeiro-acesso")}>Primeiro acesso com convite</button>
            <button type="button" className={linkClass} onClick={() => switchMode("recuperar")}>Esqueci a senha</button>
          </>
        )}
        {(mode === "primeiro-acesso" || mode === "recuperar") && (
          <button type="button" className={linkClass} onClick={() => switchMode("entrar")}>Voltar para entrar</button>
        )}
        {mode === "mfa" && (
          <button type="button" className={linkClass} onClick={() => void cancelMfa()}>Sair e usar outra conta</button>
        )}
      </div>
    </AuthCard>
  );
}
