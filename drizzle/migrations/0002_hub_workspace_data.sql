-- Per-product content of the hub screens. One row per product and slice; access follows the product itself.
create table public.product_data (
  product_id uuid not null references public.products(id) on delete cascade,
  slice text not null check (slice in ('core','acts','risks','decs','stake','docs','reports','history','links','opps')),
  data jsonb not null check (octet_length(data::text) <= 1500000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (product_id, slice)
);
grant select, insert, update on public.product_data to authenticated;
grant all on public.product_data to service_role;
alter table public.product_data enable row level security;

create policy product_data_select_product_readers on public.product_data
  for select to authenticated using (public.can_access_product(product_id));
create policy product_data_insert_product_editors on public.product_data
  for insert to authenticated with check (public.can_edit_product(product_id));
create policy product_data_update_product_editors on public.product_data
  for update to authenticated using (public.can_edit_product(product_id)) with check (public.can_edit_product(product_id));

-- Content shared by the whole hub: team directory, company settings, portfolio-level history.
create table public.hub_shared (
  key text primary key check (key in ('team','settings','history')),
  data jsonb not null check (octet_length(data::text) <= 1500000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
grant select, insert, update on public.hub_shared to authenticated;
grant all on public.hub_shared to service_role;
alter table public.hub_shared enable row level security;

create policy hub_shared_select_active_users on public.hub_shared
  for select to authenticated using (public.is_active_user());
create policy hub_shared_insert_product_management on public.hub_shared
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'gestao_produto') or public.has_role(auth.uid(), 'diretoria'));
create policy hub_shared_update_product_management on public.hub_shared
  for update to authenticated
  using (public.has_role(auth.uid(), 'gestao_produto') or public.has_role(auth.uid(), 'diretoria'))
  with check (public.has_role(auth.uid(), 'gestao_produto') or public.has_role(auth.uid(), 'diretoria'));

-- Who wrote and when is decided by the database, never by the caller.
create or replace function public.stamp_hub_row()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger product_data_stamp before insert or update on public.product_data
  for each row execute function public.stamp_hub_row();
create trigger hub_shared_stamp before insert or update on public.hub_shared
  for each row execute function public.stamp_hub_row();

-- Audit entry without the payload: these rows are large and rewritten often.
create or replace function public.audit_hub_data()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  _j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (actor_id, table_name, action, row_id, product_id, old_data, new_data)
  values (
    auth.uid(), tg_table_name, tg_op,
    coalesce((_j->>'product_id') || ':' || (_j->>'slice'), _j->>'key'),
    public.try_uuid(_j->>'product_id'),
    null,
    jsonb_build_object('bytes', octet_length((_j->'data')::text))
  );
  return null;
end $$;
create trigger audit_product_data after insert or update or delete on public.product_data
  for each row execute function public.audit_hub_data();
create trigger audit_hub_shared after insert or update or delete on public.hub_shared
  for each row execute function public.audit_hub_data();

-- A superadmin may fill demonstration products that are still empty. Existing content is never overwritten.
create or replace function public.load_demo_workspace(_payload jsonb)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare _n integer := 0; _c integer := 0;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'superadmin') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.product_data (product_id, slice, data)
  select p.id, s.key, s.value
  from jsonb_each(coalesce(_payload->'products', '{}'::jsonb)) pr
  join public.products p on p.id = public.try_uuid(pr.key) and p.is_demo
  cross join lateral jsonb_each(pr.value) s
  on conflict (product_id, slice) do nothing;
  get diagnostics _n = row_count;
  insert into public.hub_shared (key, data)
  select s.key, s.value from jsonb_each(coalesce(_payload->'shared', '{}'::jsonb)) s
  on conflict (key) do nothing;
  get diagnostics _c = row_count;
  return _n + _c;
end $$;
revoke execute on function public.load_demo_workspace(jsonb) from public, anon;
grant execute on function public.load_demo_workspace(jsonb) to authenticated, service_role;
grant execute on function public.can_edit_product(uuid) to authenticated;