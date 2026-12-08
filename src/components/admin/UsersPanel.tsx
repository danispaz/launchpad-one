import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminUsersQueryOptions, type AdminUser } from "@/lib/admin";
import { departmentsQueryOptions } from "@/lib/products";
import { ROLE_LABELS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClassificationBadge, PlainBadge } from "@/components/common/badges";
import { UserAccessDialog } from "./UserAccessDialog";

export function UsersPanel() {
  const users = useQuery(adminUsersQueryOptions);
  const departments = useQuery(departmentsQueryOptions);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const departmentName = new Map((departments.data ?? []).map((d) => [d.id, d.name]));

  if (users.isPending) return <Skeleton className="h-40 w-full" />;
  if (users.isError) return <p role="alert" className="p-6 text-sm text-critical">Não foi possível carregar os usuários.</p>;
  if (users.data.length === 0) return <p className="p-8 text-center text-sm text-muted-foreground">Nenhum usuário cadastrado.</p>;

  return (
    <>
      <div className="overflow-x-auto">
        <Table className="text-sm">
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Departamento</TableHead>
              <TableHead>Papéis</TableHead>
              <TableHead>Nível</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.data.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="py-2.5 font-medium">{user.nome}</TableCell>
                <TableCell className="text-muted-foreground">{user.email}</TableCell>
                <TableCell>{user.departmentId ? (departmentName.get(user.departmentId) ?? "—") : "—"}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {user.roles.length === 0 ? <span className="text-xs text-muted-foreground">Sem papel</span> : user.roles.map((role) => <PlainBadge key={role}>{ROLE_LABELS[role]}</PlainBadge>)}
                  </div>
                </TableCell>
                <TableCell><ClassificationBadge level={user.clearance} /></TableCell>
                <TableCell className="text-right">
                  <Button variant="outline" size="sm" onClick={() => setEditing(user)}>Editar acesso</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {editing && <UserAccessDialog key={editing.id} user={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
