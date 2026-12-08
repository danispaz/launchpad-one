import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useMe";
import { directoryQueryOptions, productMembersQueryOptions } from "@/lib/products";
import { formatDate, labelOf, MEMBER_ROLE_LABELS, type MemberRole } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { NativeSelect } from "@/components/common/fields";
import { PlainBadge } from "@/components/common/badges";

export function ProductMembersCard({ productId }: { productId: string }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const membersQuery = useQuery(productMembersQueryOptions(productId));
  const directory = useQuery(directoryQueryOptions);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<MemberRole>("leitor");
  const [validUntil, setValidUntil] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["products", productId, "members"] });
  const denied = () => toast.error("Ação não permitida", { description: "Você não pode gerenciar os membros deste produto." });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("product_members").insert({
        product_id: productId,
        user_id: userId,
        member_role: role,
        valid_until: validUntil ? new Date(`${validUntil}T23:59:59`).toISOString() : null,
        added_by: me.userId,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setUserId("");
      setValidUntil("");
      await refresh();
      toast.success("Membro adicionado");
    },
    onError: denied,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("product_members").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Membro removido");
    },
    onError: denied,
  });

  const names = new Map((directory.data ?? []).map((person) => [person.id, person.nome]));
  const members = membersQuery.data?.members ?? [];
  const canManage = membersQuery.data?.canManage ?? false;
  const memberIds = new Set(members.map((member) => member.user_id));
  const candidates = (directory.data ?? []).filter((person) => !memberIds.has(person.id));
  const now = Date.now();

  return (
    <section className="rounded-lg border bg-card p-5" aria-labelledby="members-title">
      <h2 id="members-title" className="text-sm font-semibold">Membros com acesso</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Apenas membros ativos com nível de acesso suficiente veem este produto. Diretoria e superadmin dispensam a associação.
      </p>

      {membersQuery.isPending ? (
        <Skeleton className="mt-4 h-24 w-full" />
      ) : membersQuery.isError ? (
        <p role="alert" className="mt-4 text-sm text-critical">Não foi possível carregar os membros.</p>
      ) : members.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nenhum membro associado.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {members.map((member) => {
            const expired = member.valid_until !== null && new Date(member.valid_until).getTime() <= now;
            return (
              <li key={member.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{names.get(member.user_id) ?? "Pessoa fora do seu diretório"}</p>
                  <p className="text-xs text-muted-foreground">
                    {labelOf(MEMBER_ROLE_LABELS, member.member_role)} · {member.valid_until ? `válido até ${formatDate(member.valid_until)}` : "sem data de expiração"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {expired && <PlainBadge className="bg-warning text-warning-foreground">Expirado</PlainBadge>}
                  {canManage && (
                    <Button variant="ghost" size="icon" aria-label="Remover membro" disabled={remove.isPending} onClick={() => remove.mutate(member.id)}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canManage && (
        <form
          className="mt-4 grid grid-cols-1 gap-2 border-t pt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            if (userId) add.mutate();
          }}
        >
          <NativeSelect aria-label="Pessoa" value={userId} onChange={(event) => setUserId(event.target.value)}>
            <option value="">Selecione uma pessoa</option>
            {candidates.map((person) => <option key={person.id} value={person.id}>{person.nome}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Papel no produto" value={role} onChange={(event) => setRole(event.target.value as MemberRole)}>
            {Object.entries(MEMBER_ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </NativeSelect>
          <Input type="date" aria-label="Válido até" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
          <Button type="submit" disabled={!userId || add.isPending}>
            <UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Adicionar
          </Button>
        </form>
      )}
    </section>
  );
}
