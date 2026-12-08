import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useMe";
import type { AdminUser } from "@/lib/admin";
import { departmentsQueryOptions } from "@/lib/products";
import { CLASSIFICATIONS, ROLE_LABELS, ROLES, type AppRole } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, NativeSelect } from "@/components/common/fields";

export interface UserAccessDialogProps {
  user: AdminUser;
  onClose: () => void;
}

export function UserAccessDialog({ user, onClose }: UserAccessDialogProps) {
  const me = useMe();
  const queryClient = useQueryClient();
  const departments = useQuery(departmentsQueryOptions);
  const [roles, setRoles] = useState<AppRole[]>(user.roles);
  const [clearance, setClearance] = useState(user.clearance);
  const [departmentId, setDepartmentId] = useState(user.departmentId ?? "");
  // The database refuses changes to one's own roles and clearance; the form says so up front.
  const isSelf = user.id === me.userId;

  const save = useMutation({
    mutationFn: async () => {
      const toAdd = roles.filter((role) => !user.roles.includes(role));
      const toRemove = user.roles.filter((role) => !roles.includes(role));
      if (!isSelf) {
        if (toAdd.length > 0) {
          const { error } = await supabase.from("user_roles").insert(toAdd.map((role) => ({ user_id: user.id, role, granted_by: me.userId })));
          if (error) throw new Error(error.message);
        }
        if (toRemove.length > 0) {
          const { error } = await supabase.from("user_roles").delete().eq("user_id", user.id).in("role", toRemove);
          if (error) throw new Error(error.message);
        }
        if (clearance !== user.clearance) {
          const { error } = await supabase.from("user_clearances").upsert({ user_id: user.id, level: clearance, updated_by: me.userId });
          if (error) throw new Error(error.message);
        }
      }
      if ((departmentId || null) !== user.departmentId) {
        const { error } = await supabase.from("profiles").update({ department_id: departmentId || null }).eq("id", user.id);
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("Acesso atualizado");
      onClose();
    },
    onError: () => toast.error("Não foi possível atualizar o acesso"),
  });

  const toggle = (role: AppRole, checked: boolean) =>
    setRoles((current) => (checked ? [...current, role] : current.filter((item) => item !== role)));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Acesso de {user.nome}</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {isSelf && (
            <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
              Você não pode alterar os seus próprios papéis nem o seu nível de acesso. Outro superadmin precisa fazer isso.
            </p>
          )}
          <fieldset disabled={isSelf} className="space-y-2">
            <legend className="text-xs font-medium">Papéis</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLES.map((role) => (
                <label key={role} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={roles.includes(role)} disabled={isSelf} onCheckedChange={(checked) => toggle(role, checked === true)} />
                  {ROLE_LABELS[role]}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Nível de acesso (clearance)" htmlFor="ua-clearance">
            <NativeSelect id="ua-clearance" disabled={isSelf} value={clearance} onChange={(event) => setClearance(Number(event.target.value))}>
              {CLASSIFICATIONS.map((c) => <option key={c.level} value={c.level}>{c.code} · {c.label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Departamento" htmlFor="ua-department">
            <NativeSelect id="ua-department" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
              <option value="">Não definido</option>
              {(departments.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Salvando..." : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
