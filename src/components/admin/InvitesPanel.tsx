import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useMe";
import { invitesQueryOptions } from "@/lib/admin";
import { departmentsQueryOptions } from "@/lib/products";
import { CLASSIFICATIONS, formatDate, ROLE_LABELS, ROLES } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, NativeSelect } from "@/components/common/fields";
import { ClassificationBadge, PlainBadge } from "@/components/common/badges";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido").max(255),
  nome: z.string().trim().max(120),
  role: z.enum(ROLES as [(typeof ROLES)[number], ...(typeof ROLES)[number][]]),
  clearance: z.enum(["0", "1", "2", "3", "4"]),
  department_id: z.string(),
});
type Values = z.infer<typeof schema>;

export function InvitesPanel() {
  const me = useMe();
  const queryClient = useQueryClient();
  const invites = useQuery(invitesQueryOptions);
  const departments = useQuery(departmentsQueryOptions);
  const { register, handleSubmit, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", nome: "", role: "colaborador", clearance: "1", department_id: "" },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "invites"] });

  const create = useMutation({
    mutationFn: async (values: Values) => {
      const { error } = await supabase.from("access_invites").insert({
        email: values.email,
        nome: values.nome || null,
        role: values.role,
        clearance: Number(values.clearance),
        department_id: values.department_id || null,
        invited_by: me.userId,
      });
      if (error) throw new Error(error.code === "23505" ? "Este e-mail já tem um convite." : "Não foi possível criar o convite.");
    },
    onSuccess: async () => {
      reset();
      await refresh();
      toast.success("Convite criado", { description: "Peça à pessoa para usar “Primeiro acesso com convite” na tela de entrada." });
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("access_invites").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: () => toast.error("Não foi possível remover o convite"),
  });

  return (
    <div className="space-y-5 p-4">
      <form onSubmit={handleSubmit((values) => create.mutate(values))} className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6" noValidate>
        <Field label="E-mail" htmlFor="inv-email" error={formState.errors.email?.message} className="lg:col-span-2">
          <Input id="inv-email" type="email" {...register("email")} />
        </Field>
        <Field label="Nome" htmlFor="inv-nome" error={formState.errors.nome?.message}>
          <Input id="inv-nome" {...register("nome")} />
        </Field>
        <Field label="Papel" htmlFor="inv-role">
          <NativeSelect id="inv-role" {...register("role")}>
            {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Nível de acesso" htmlFor="inv-clearance">
          <NativeSelect id="inv-clearance" {...register("clearance")}>
            {CLASSIFICATIONS.map((c) => <option key={c.level} value={String(c.level)}>{c.code} · {c.label}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Departamento" htmlFor="inv-department">
          <NativeSelect id="inv-department" {...register("department_id")}>
            <option value="">Não definido</option>
            {(departments.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </NativeSelect>
        </Field>
        <div className="lg:col-span-6">
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Criando..." : "Criar convite"}</Button>
        </div>
      </form>

      {invites.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : invites.isError ? (
        <p role="alert" className="text-sm text-critical">Não foi possível carregar os convites.</p>
      ) : invites.data.length === 0 ? (
        <p className="border-t pt-4 text-sm text-muted-foreground">Nenhum convite criado.</p>
      ) : (
        <ul className="divide-y border-t">
          {invites.data.map((invite) => (
            <li key={invite.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{invite.email}</p>
                <p className="text-xs text-muted-foreground">
                  {invite.accepted_at ? `Aceito em ${formatDate(invite.accepted_at)}` : `Pendente desde ${formatDate(invite.created_at)}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <PlainBadge>{ROLE_LABELS[invite.role]}</PlainBadge>
                <ClassificationBadge level={invite.clearance} />
                <Button variant="ghost" size="icon" aria-label={`Remover convite de ${invite.email}`} disabled={remove.isPending} onClick={() => remove.mutate(invite.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
