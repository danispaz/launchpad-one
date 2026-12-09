import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/domain";
import type { StoredJson } from "@/lib/hub-state";
import { normalizePolicy, type AiPolicy } from "@/lib/ai-policy";

export interface AdminUser {
  id: string;
  nome: string;
  email: string;
  departmentId: string | null;
  roles: AppRole[];
  clearance: number;
}

// Three flat reads merged in memory; the database returns other people's rows only to a superadmin.
export const adminUsersQueryOptions = queryOptions({
  queryKey: ["admin", "users"],
  queryFn: async (): Promise<AdminUser[]> => {
    const [profiles, roles, clearances] = await Promise.all([
      supabase.from("profiles").select("id, nome, email, department_id").order("nome"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("user_clearances").select("user_id, level"),
    ]);
    if (profiles.error) throw new Error(profiles.error.message);
    if (roles.error) throw new Error(roles.error.message);
    if (clearances.error) throw new Error(clearances.error.message);

    const rolesByUser = new Map<string, AppRole[]>();
    for (const row of roles.data) rolesByUser.set(row.user_id, [...(rolesByUser.get(row.user_id) ?? []), row.role]);
    const levelByUser = new Map(clearances.data.map((row) => [row.user_id, row.level]));

    return profiles.data.map((profile) => ({
      id: profile.id,
      nome: profile.nome,
      email: profile.email,
      departmentId: profile.department_id,
      roles: rolesByUser.get(profile.id) ?? [],
      clearance: levelByUser.get(profile.id) ?? 0,
    }));
  },
});

export const invitesQueryOptions = queryOptions({
  queryKey: ["admin", "invites"],
  queryFn: async () => {
    const { data, error } = await supabase.from("access_invites").select("*").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  },
});

/** AI use policy, the products it can name and what was sent. Superadmin only: the database returns nothing to anyone else. */
export const aiPolicyQueryOptions = queryOptions({
  queryKey: ["admin", "ai-policy"],
  queryFn: async () => {
    const { data, error } = await supabase.from("app_settings").select("value").eq("key", "ai_policy").maybeSingle();
    if (error) throw new Error(error.message);
    return normalizePolicy(data?.value);
  },
});

export const aiProductsQueryOptions = queryOptions({
  queryKey: ["admin", "ai-products"],
  queryFn: async () => {
    const { data, error } = await supabase.from("products").select("id, name, classification, is_demo").is("deleted_at", null).order("name");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const aiLogQueryOptions = queryOptions({
  queryKey: ["admin", "ai-log"],
  queryFn: async () => {
    const { data, error } = await supabase.from("ai_processing_log")
      .select("id, created_at, purpose, provider, classification, fields, chars_sent, removed_items, status, detail, cost_usd, product_id")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return data;
  },
});

export async function saveAiPolicy(policy: AiPolicy): Promise<void> {
  const { data, error } = await supabase.from("app_settings").update({ value: policy as unknown as StoredJson }).eq("key", "ai_policy").select("key");
  if (error || data.length === 0) throw new Error("Não foi possível salvar a política de IA.");
}
