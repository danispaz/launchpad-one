import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/domain";

export interface Me {
  userId: string;
  email: string;
  nome: string;
  departmentId: string | null;
  roles: AppRole[];
  clearance: number;
}

/**
 * The signed-in person's own profile, roles and clearance.
 * These values only drive what the screens offer; the database decides what is allowed.
 */
export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me> => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("Sessão expirada. Entre novamente.");
    const userId = auth.user.id;

    const [profile, roles, clearance] = await Promise.all([
      supabase.from("profiles").select("nome, email, department_id").eq("id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("user_clearances").select("level").eq("user_id", userId).maybeSingle(),
    ]);
    if (profile.error) throw new Error(profile.error.message);
    if (roles.error) throw new Error(roles.error.message);
    if (clearance.error) throw new Error(clearance.error.message);

    return {
      userId,
      email: profile.data?.email ?? auth.user.email ?? "",
      nome: profile.data?.nome || auth.user.email || "Usuário",
      departmentId: profile.data?.department_id ?? null,
      roles: (roles.data ?? []).map((r) => r.role),
      clearance: clearance.data?.level ?? 0,
    };
  },
});

export function hasAnyRole(me: Me, ...roles: AppRole[]): boolean {
  return roles.some((role) => me.roles.includes(role));
}
