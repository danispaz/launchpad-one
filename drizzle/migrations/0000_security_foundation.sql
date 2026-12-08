
create type public.app_role as enum ('superadmin','diretoria','gestao_produto','gestor_departamento','colaborador','observador','convidado_externo');

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- ============ tables ============
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.business_units (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text not null,
  avatar_url text,
  department_id uuid references public.departments(id) on delete set null,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_department_id_idx on public.profiles(department_id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles(user_id);

create table public.user_clearances (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  level smallint not null default 0 check (level between 0 and 4),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.access_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  nome text,
  role public.app_role not null,
  clearance smallint not null default 0 check (clearance between 0 and 4),
  department_id uuid references public.departments(id) on delete set null,
  invited_by uuid,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index access_invites_department_id_idx on public.access_invites(department_id);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  summary text not null default '' check (length(summary) <= 2000),
  category text not null check (category in ('tecnologia','consultoria','contabilidade','tributario','juridico','financeiro')),
  business_unit_id uuid references public.business_units(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  sponsor_id uuid references public.profiles(id) on delete set null,
  owner_display text,
  sponsor_display text,
  lifecycle_stage text not null default 'estruturacao' check (lifecycle_stage in ('estruturacao','discovery','desenvolvimento','preparacao_comercial','pronto_para_lancamento','lancado','em_evolucao')),
  health text not null default 'no_prazo' check (health in ('no_prazo','atencao','critico')),
  priority text not null default 'media' check (priority in ('baixa','media','alta','critica')),
  launch_date date,
  classification smallint not null default 1 check (classification between 0 and 4),
  is_demo boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index products_business_unit_id_idx on public.products(business_unit_id);
create index products_owner_id_idx on public.products(owner_id);
create index products_sponsor_id_idx on public.products(sponsor_id);
create index products_stage_idx on public.products(lifecycle_stage);

create table public.product_members (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'leitor' check (member_role in ('responsavel','editor','leitor')),
  valid_until timestamptz,
  added_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index product_members_product_id_idx on public.product_members(product_id);
create index product_members_user_id_idx on public.product_members(user_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  table_name text not null,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  row_id text,
  product_id uuid,
  old_data jsonb,
  new_data jsonb
);
create index audit_log_occurred_at_idx on public.audit_log(occurred_at desc);
create index audit_log_product_id_idx on public.audit_log(product_id);
create index audit_log_actor_id_idx on public.audit_log(actor_id);

-- ============ access functions ============
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid())
$$;

create or replace function public.current_clearance()
returns smallint language sql stable security definer set search_path = public as $$
  select coalesce((select level from public.user_clearances where user_id = auth.uid()), 0)::smallint
$$;

create or replace function public.is_product_member(_product_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.product_members
    where product_id = _product_id and user_id = auth.uid()
      and (valid_until is null or valid_until > now())
  )
$$;

create or replace function public.can_access(_product_id uuid, _classification smallint)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and _classification <= public.current_clearance()
    and (
      public.has_role(auth.uid(), 'diretoria')
      or public.has_role(auth.uid(), 'superadmin')
      or public.is_product_member(_product_id)
    )
$$;

create or replace function public.can_edit(_product_id uuid, _classification smallint)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and _classification <= public.current_clearance()
    and (
      public.has_role(auth.uid(), 'diretoria')
      or exists (
        select 1 from public.product_members
        where product_id = _product_id and user_id = auth.uid()
          and member_role in ('responsavel','editor')
          and (valid_until is null or valid_until > now())
      )
    )
$$;

create or replace function public.can_access_product(_product_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.products p where p.id = _product_id and public.can_access(p.id, p.classification))
$$;

create or replace function public.can_edit_product(_product_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.products p where p.id = _product_id and public.can_edit(p.id, p.classification))
$$;

create or replace function public.can_manage_members(_product_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.has_role(auth.uid(), 'superadmin')
    or (
      public.can_access_product(_product_id)
      and (
        public.has_role(auth.uid(), 'diretoria')
        or exists (
          select 1 from public.product_members
          where product_id = _product_id and user_id = auth.uid()
            and member_role = 'responsavel'
            and (valid_until is null or valid_until > now())
        )
      )
    )
  )
$$;

create or replace function public.try_uuid(_value text)
returns uuid language plpgsql immutable set search_path = public as $$
begin return _value::uuid; exception when others then return null; end $$;

-- limited directory: name and department only, never email
create or replace function public.people_directory()
returns table (id uuid, nome text, department_id uuid)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.department_id
  from public.profiles p
  where auth.uid() is not null and (
    p.id = auth.uid()
    or public.has_role(auth.uid(), 'superadmin')
    or public.has_role(auth.uid(), 'diretoria')
    or exists (
      select 1 from public.product_members mine
      join public.product_members theirs on theirs.product_id = mine.product_id
      where mine.user_id = auth.uid() and theirs.user_id = p.id
        and (mine.valid_until is null or mine.valid_until > now())
        and (theirs.valid_until is null or theirs.valid_until > now())
    )
  )
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_active_user() from public, anon;
revoke execute on function public.current_clearance() from public, anon;
revoke execute on function public.is_product_member(uuid) from public, anon;
revoke execute on function public.can_access(uuid, smallint) from public, anon;
revoke execute on function public.can_edit(uuid, smallint) from public, anon;
revoke execute on function public.can_access_product(uuid) from public, anon;
revoke execute on function public.can_edit_product(uuid) from public, anon;
revoke execute on function public.can_manage_members(uuid) from public, anon;
revoke execute on function public.people_directory() from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.is_active_user() to authenticated, service_role;
grant execute on function public.current_clearance() to authenticated, service_role;
grant execute on function public.is_product_member(uuid) to authenticated, service_role;
grant execute on function public.can_access(uuid, smallint) to authenticated, service_role;
grant execute on function public.can_edit(uuid, smallint) to authenticated, service_role;
grant execute on function public.can_access_product(uuid) to authenticated, service_role;
grant execute on function public.can_edit_product(uuid) to authenticated, service_role;
grant execute on function public.can_manage_members(uuid) to authenticated, service_role;
grant execute on function public.people_directory() to authenticated, service_role;

-- ============ grants (anon gets nothing) ============
revoke all on public.departments, public.business_units, public.profiles, public.user_roles, public.user_clearances,
  public.access_invites, public.app_settings, public.products, public.product_members, public.audit_log
  from anon, authenticated;

grant select, insert, update, delete on public.departments, public.business_units to authenticated;
grant select on public.profiles to authenticated;
grant update (nome, avatar_url, preferences, department_id) on public.profiles to authenticated;
grant select, insert, delete on public.user_roles to authenticated;
grant select, insert, update on public.user_clearances to authenticated;
grant select, insert, delete on public.access_invites to authenticated;
grant select, update on public.app_settings to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_members to authenticated;
grant select on public.audit_log to authenticated;

grant all on public.departments, public.business_units, public.profiles, public.user_roles, public.user_clearances,
  public.access_invites, public.app_settings, public.products, public.product_members to service_role;
revoke all on public.audit_log from service_role;
grant select on public.audit_log to service_role;

-- ============ row level security ============
alter table public.departments enable row level security;
alter table public.business_units enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_clearances enable row level security;
alter table public.access_invites enable row level security;
alter table public.app_settings enable row level security;
alter table public.products enable row level security;
alter table public.product_members enable row level security;
alter table public.audit_log enable row level security;

-- departments / business units
create policy "departments_select_active_users" on public.departments for select to authenticated using (public.is_active_user());
create policy "departments_insert_superadmin" on public.departments for insert to authenticated with check (public.has_role(auth.uid(), 'superadmin'));
create policy "departments_update_superadmin" on public.departments for update to authenticated using (public.has_role(auth.uid(), 'superadmin')) with check (public.has_role(auth.uid(), 'superadmin'));
create policy "departments_delete_superadmin" on public.departments for delete to authenticated using (public.has_role(auth.uid(), 'superadmin'));

create policy "business_units_select_active_users" on public.business_units for select to authenticated using (public.is_active_user());
create policy "business_units_insert_superadmin" on public.business_units for insert to authenticated with check (public.has_role(auth.uid(), 'superadmin'));
create policy "business_units_update_superadmin" on public.business_units for update to authenticated using (public.has_role(auth.uid(), 'superadmin')) with check (public.has_role(auth.uid(), 'superadmin'));
create policy "business_units_delete_superadmin" on public.business_units for delete to authenticated using (public.has_role(auth.uid(), 'superadmin'));

-- profiles
create policy "profiles_select_own_or_superadmin" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'superadmin'));
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_update_superadmin" on public.profiles for update to authenticated
  using (public.has_role(auth.uid(), 'superadmin')) with check (public.has_role(auth.uid(), 'superadmin'));

create or replace function public.guard_profile_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'superadmin') then
    if new.department_id is distinct from old.department_id or new.email is distinct from old.email or new.id is distinct from old.id then
      raise exception 'Apenas o superadmin pode alterar campos sensíveis do perfil';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard_update before update on public.profiles for each row execute function public.guard_profile_update();

-- user_roles
create policy "user_roles_select_own_or_admin" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'superadmin') or public.has_role(auth.uid(), 'diretoria'));
create policy "user_roles_insert_superadmin_not_self" on public.user_roles for insert to authenticated
  with check (public.has_role(auth.uid(), 'superadmin') and user_id <> auth.uid());
create policy "user_roles_delete_superadmin_not_self" on public.user_roles for delete to authenticated
  using (public.has_role(auth.uid(), 'superadmin') and user_id <> auth.uid());

-- user_clearances
create policy "user_clearances_select_own_or_admin" on public.user_clearances for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'superadmin') or public.has_role(auth.uid(), 'diretoria'));
create policy "user_clearances_insert_superadmin_not_self" on public.user_clearances for insert to authenticated
  with check (public.has_role(auth.uid(), 'superadmin') and user_id <> auth.uid());
create policy "user_clearances_update_superadmin_not_self" on public.user_clearances for update to authenticated
  using (public.has_role(auth.uid(), 'superadmin') and user_id <> auth.uid())
  with check (public.has_role(auth.uid(), 'superadmin') and user_id <> auth.uid());

-- access_invites
create policy "access_invites_select_superadmin" on public.access_invites for select to authenticated using (public.has_role(auth.uid(), 'superadmin'));
create policy "access_invites_insert_superadmin" on public.access_invites for insert to authenticated
  with check (public.has_role(auth.uid(), 'superadmin') and invited_by = auth.uid() and accepted_at is null);
create policy "access_invites_delete_superadmin" on public.access_invites for delete to authenticated using (public.has_role(auth.uid(), 'superadmin'));

-- app_settings
create policy "app_settings_select_superadmin" on public.app_settings for select to authenticated using (public.has_role(auth.uid(), 'superadmin'));
create policy "app_settings_update_superadmin" on public.app_settings for update to authenticated
  using (public.has_role(auth.uid(), 'superadmin')) with check (public.has_role(auth.uid(), 'superadmin'));

-- products
create policy "products_select_by_clearance_and_membership" on public.products for select to authenticated
  using (public.can_access(id, classification));
create policy "products_insert_product_management" on public.products for insert to authenticated
  with check (
    (public.has_role(auth.uid(), 'gestao_produto') or public.has_role(auth.uid(), 'diretoria'))
    and classification <= public.current_clearance()
    and created_by = auth.uid()
  );
create policy "products_update_editors" on public.products for update to authenticated
  using (public.can_edit(id, classification)) with check (public.can_edit(id, classification));
create policy "products_delete_diretoria" on public.products for delete to authenticated
  using (public.has_role(auth.uid(), 'diretoria') and public.can_access(id, classification));

-- product_members
create policy "product_members_select" on public.product_members for select to authenticated
  using (user_id = auth.uid() or public.can_access_product(product_id) or public.can_manage_members(product_id));
create policy "product_members_insert_managers" on public.product_members for insert to authenticated
  with check (public.can_manage_members(product_id));
create policy "product_members_update_managers" on public.product_members for update to authenticated
  using (public.can_manage_members(product_id)) with check (public.can_manage_members(product_id));
create policy "product_members_delete_managers" on public.product_members for delete to authenticated
  using (public.can_manage_members(product_id));

-- audit_log: read only for superadmin and diretoria; no write policy for anyone
create policy "audit_log_select_admin" on public.audit_log for select to authenticated
  using (public.has_role(auth.uid(), 'superadmin') or public.has_role(auth.uid(), 'diretoria'));

create or replace function public.audit_log_immutable() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'audit_log é somente de inclusão: alterações e exclusões não são permitidas'; end $$;
create trigger audit_log_no_update_delete before update or delete on public.audit_log for each row execute function public.audit_log_immutable();
create trigger audit_log_no_truncate before truncate on public.audit_log for each statement execute function public.audit_log_immutable();

create or replace function public.audit_row() returns trigger language plpgsql security definer set search_path = public as $$
declare
  _old jsonb; _new jsonb; _row_id text; _product_id uuid;
begin
  if tg_op = 'INSERT' then _new := to_jsonb(new);
  elsif tg_op = 'UPDATE' then _old := to_jsonb(old); _new := to_jsonb(new);
  else _old := to_jsonb(old);
  end if;
  _row_id := coalesce(_new->>'id', _old->>'id', _new->>'user_id', _old->>'user_id', _new->>'key', _old->>'key');
  if tg_table_name = 'products' then
    _product_id := public.try_uuid(coalesce(_new->>'id', _old->>'id'));
  else
    _product_id := public.try_uuid(coalesce(_new->>'product_id', _old->>'product_id'));
  end if;
  insert into public.audit_log (actor_id, table_name, action, row_id, product_id, old_data, new_data)
  values (auth.uid(), tg_table_name, tg_op, _row_id, _product_id, _old, _new);
  return null;
end $$;
revoke execute on function public.audit_row() from public, anon, authenticated;

-- creator becomes responsible member
create or replace function public.add_creator_as_member() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null and exists (select 1 from public.profiles where id = new.created_by) then
    insert into public.product_members (product_id, user_id, member_role, added_by)
    values (new.id, new.created_by, 'responsavel', new.created_by)
    on conflict (product_id, user_id) do nothing;
  end if;
  return null;
end $$;
revoke execute on function public.add_creator_as_member() from public, anon, authenticated;
create trigger products_add_creator_member after insert on public.products for each row execute function public.add_creator_as_member();

-- new accounts: only with an invitation; the invitation carries role, clearance and department
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  _inv public.access_invites%rowtype;
  _require boolean;
begin
  select * into _inv from public.access_invites where email = lower(new.email) and accepted_at is null;
  select (value #>> '{}')::boolean into _require from public.app_settings where key = 'signup_requires_invite';
  if _inv.id is null and coalesce(_require, true) then
    raise exception 'Cadastro permitido apenas com convite';
  end if;
  insert into public.profiles (id, nome, email, department_id)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), _inv.nome, split_part(new.email, '@', 1)), lower(new.email), _inv.department_id);
  insert into public.user_clearances (user_id, level) values (new.id, coalesce(_inv.clearance, 0));
  if _inv.id is not null then
    insert into public.user_roles (user_id, role, granted_by) values (new.id, _inv.role, _inv.invited_by);
    update public.access_invites set accepted_at = now() where id = _inv.id;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- updated_at
create trigger departments_set_updated_at before update on public.departments for each row execute function public.set_updated_at();
create trigger business_units_set_updated_at before update on public.business_units for each row execute function public.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger user_clearances_set_updated_at before update on public.user_clearances for each row execute function public.set_updated_at();
create trigger app_settings_set_updated_at before update on public.app_settings for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger product_members_set_updated_at before update on public.product_members for each row execute function public.set_updated_at();

-- ============ private documents storage ============
create policy "documents_select_product_access" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.can_access_product(public.try_uuid((storage.foldername(name))[1])));
create policy "documents_insert_product_editors" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.can_edit_product(public.try_uuid((storage.foldername(name))[1])));
create policy "documents_update_product_editors" on storage.objects for update to authenticated
  using (bucket_id = 'documents' and public.can_edit_product(public.try_uuid((storage.foldername(name))[1])))
  with check (bucket_id = 'documents' and public.can_edit_product(public.try_uuid((storage.foldername(name))[1])));
create policy "documents_delete_product_editors" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.can_edit_product(public.try_uuid((storage.foldername(name))[1])));

-- ============ demonstration data (fictitious) ============
insert into public.app_settings (key, value) values ('signup_requires_invite', 'true'::jsonb);

insert into public.departments (name) values
  ('Produto'), ('Tecnologia'), ('Comercial'), ('Marketing'), ('Jurídico'), ('Financeiro'), ('Operações'), ('Experiência do Cliente');

insert into public.business_units (id, name) values
  ('10000000-0000-4000-8000-000000000001', 'Tecnologia'),
  ('10000000-0000-4000-8000-000000000002', 'Consultoria'),
  ('10000000-0000-4000-8000-000000000003', 'Contabilidade'),
  ('10000000-0000-4000-8000-000000000004', 'Tributário'),
  ('10000000-0000-4000-8000-000000000005', 'Jurídico'),
  ('10000000-0000-4000-8000-000000000006', 'Financeiro');

insert into public.products (name, summary, category, business_unit_id, owner_display, sponsor_display, lifecycle_stage, health, priority, launch_date, classification, is_demo) values
  ('Portal Fiscal 360', 'Painel único de obrigações fiscais com alertas de prazo para médias empresas.', 'tecnologia', '10000000-0000-4000-8000-000000000001', 'Helena Duarte', 'Otávio Brandão', 'desenvolvimento', 'no_prazo', 'alta', current_date + 75, 1, true),
  ('Diagnóstico de Eficiência Operacional', 'Consultoria de 6 semanas com mapa de processos e plano de ganhos rápidos.', 'consultoria', '10000000-0000-4000-8000-000000000002', 'Rafael Monteiro', 'Lívia Sampaio', 'preparacao_comercial', 'atencao', 'media', current_date + 30, 1, true),
  ('Contabilidade Contínua', 'Fechamento contábil mensal em D+3 com conciliação automatizada.', 'contabilidade', '10000000-0000-4000-8000-000000000003', 'Bianca Tavares', 'Otávio Brandão', 'lancado', 'no_prazo', 'media', current_date - 120, 0, true),
  ('Revisão Tributária Preventiva', 'Revisão anual de enquadramento e créditos com parecer executivo.', 'tributario', '10000000-0000-4000-8000-000000000004', 'Caio Nogueira', 'Lívia Sampaio', 'discovery', 'no_prazo', 'alta', current_date + 160, 2, true),
  ('Assinatura Jurídica Empresarial', 'Plano mensal de consultas e revisão de contratos para PMEs.', 'juridico', '10000000-0000-4000-8000-000000000005', 'Marina Pacheco', 'Eduardo Vilela', 'pronto_para_lancamento', 'no_prazo', 'alta', current_date + 12, 2, true),
  ('Tesouraria Inteligente', 'Projeção de caixa de 13 semanas com cenários e recomendações.', 'financeiro', '10000000-0000-4000-8000-000000000006', 'Thiago Arantes', 'Eduardo Vilela', 'desenvolvimento', 'critico', 'critica', current_date + 45, 3, true),
  ('Hub de Integrações ERP', 'Conectores prontos entre ERPs de mercado e os serviços do grupo.', 'tecnologia', '10000000-0000-4000-8000-000000000001', 'Helena Duarte', 'Otávio Brandão', 'em_evolucao', 'no_prazo', 'media', current_date - 300, 1, true),
  ('Estruturação Societária Estratégica', 'Oferta combinada jurídico-tributária para reorganizações societárias.', 'juridico', '10000000-0000-4000-8000-000000000005', 'Marina Pacheco', 'Lívia Sampaio', 'estruturacao', 'atencao', 'alta', current_date + 240, 4, true);

-- ============ audit triggers (after seed, so the log starts clean) ============
create trigger audit_departments after insert or update or delete on public.departments for each row execute function public.audit_row();
create trigger audit_business_units after insert or update or delete on public.business_units for each row execute function public.audit_row();
create trigger audit_profiles after insert or update or delete on public.profiles for each row execute function public.audit_row();
create trigger audit_user_roles after insert or update or delete on public.user_roles for each row execute function public.audit_row();
create trigger audit_user_clearances after insert or update or delete on public.user_clearances for each row execute function public.audit_row();
create trigger audit_access_invites after insert or update or delete on public.access_invites for each row execute function public.audit_row();
create trigger audit_app_settings after insert or update or delete on public.app_settings for each row execute function public.audit_row();
create trigger audit_products after insert or update or delete on public.products for each row execute function public.audit_row();
create trigger audit_product_members after insert or update or delete on public.product_members for each row execute function public.audit_row();
