import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Row-level rules in the database already limit these reads to what the person may see.
export const productsQueryOptions = queryOptions({
  queryKey: ["products"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("products")
      .select("*, business_units(name)")
      .is("deleted_at", null)
      .order("name");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const productQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ["products", id],
    queryFn: async () => {
      if (!UUID.test(id)) throw notFound();
      const { data, error } = await supabase
        .from("products")
        .select("*, business_units(name)")
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw new Error(error.message);
      // A product outside the person's clearance or memberships is indistinguishable from a missing one.
      if (!data) throw notFound();
      return data;
    },
  });

export type ProductWithUnit = Awaited<ReturnType<NonNullable<typeof productsQueryOptions.queryFn>>>[number];

export const businessUnitsQueryOptions = queryOptions({
  queryKey: ["business-units"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("business_units").select("id, name").order("name");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const departmentsQueryOptions = queryOptions({
  queryKey: ["departments"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("departments").select("id, name").order("name");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const directoryQueryOptions = queryOptions({
  queryKey: ["people-directory"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("people_directory");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const productMembersQueryOptions = (productId: string) =>
  queryOptions({
    queryKey: ["products", productId, "members"],
    queryFn: async () => {
      const [members, canManage] = await Promise.all([
        supabase.from("product_members").select("*").eq("product_id", productId).order("created_at"),
        supabase.rpc("can_manage_members", { _product_id: productId }),
      ]);
      if (members.error) throw new Error(members.error.message);
      if (canManage.error) throw new Error(canManage.error.message);
      return { members: members.data, canManage: canManage.data === true };
    },
  });
