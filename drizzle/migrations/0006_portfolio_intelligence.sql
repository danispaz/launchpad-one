-- Portfolio intelligence: recommendations, analysis runs and the re-analysis queue.

create table public.intelligence_runs (
  id uuid primary key default gen_random_uuid(),
  started_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('portfolio','produto')),
  product_id uuid references public.products(id) on delete cascade,
  trigger_kind text not null default 'manual' check (trigger_kind in ('manual','automatico')),
  status text not null default 'em_analise' check (status in ('na_fila','em_analise','concluida','concluida_com_ressalvas','falha','aguardando_informacoes')),
  engine_version text not null,
  rules_version integer not null default 1,
  summary jsonb not null default '{}'::jsonb,
  error text,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index intelligence_runs_started_by_idx on public.intelligence_runs (started_by, created_at desc);
create index intelligence_runs_product_idx on public.intelligence_runs (product_id);
grant select, insert, update on public.intelligence_runs to authenticated;
grant all on public.intelligence_runs to service_role;
alter table public.intelligence_runs enable row level security;
create policy intelligence_runs_select_own_or_diretoria on public.intelligence_runs for select to authenticated
  using (started_by = auth.uid() or public.has_role(auth.uid(), 'diretoria'));
create policy intelligence_runs_insert_own on public.intelligence_runs for insert to authenticated
  with check (started_by = auth.uid() and public.is_active_user() and (product_id is null or public.can_access_product(product_id)));
create policy intelligence_runs_update_own on public.intelligence_runs for update to authenticated
  using (started_by = auth.uid()) with check (started_by = auth.uid() and (product_id is null or public.can_access_product(product_id)));
create trigger intelligence_runs_updated_at before update on public.intelligence_runs for each row execute function public.set_updated_at();
create trigger audit_intelligence_runs after insert or update or delete on public.intelligence_runs for each row execute function public.audit_row();

create table public.intelligence_recommendations (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  kind text not null check (kind in ('cross_sell','upsell','oferta_combinada','produto_entrada','recorrencia','dependencia','sobreposicao','lacuna','nova_receita','sinergia_operacional')),
  product_id uuid not null references public.products(id) on delete cascade,
  related_product_id uuid references public.products(id) on delete cascade,
  title text not null,
  score smallint check (score between 0 and 100),
  confidence smallint not null check (confidence between 0 and 100),
  coverage smallint not null check (coverage between 0 and 100),
  payload jsonb not null default '{}'::jsonb,
  fingerprint text not null,
  source text not null default 'regras' check (source in ('regras','ia')),
  engine_version text not null,
  rules_version integer not null default 1,
  run_id uuid references public.intelligence_runs(id) on delete set null,
  status text not null default 'nova' check (status in ('nova','em_avaliacao','aguardando_informacoes','aprovada_investigacao','convertida','descartada','adiada','desatualizada')),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  decision_reason text,
  decision_note text,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (related_product_id is null or related_product_id <> product_id)
);
create index intelligence_recommendations_product_idx on public.intelligence_recommendations (product_id);
create index intelligence_recommendations_related_idx on public.intelligence_recommendations (related_product_id);
create index intelligence_recommendations_status_idx on public.intelligence_recommendations (status);
create index intelligence_recommendations_run_idx on public.intelligence_recommendations (run_id);
create index intelligence_recommendations_decided_by_idx on public.intelligence_recommendations (decided_by);
grant select, insert, update on public.intelligence_recommendations to authenticated;
grant all on public.intelligence_recommendations to service_role;
alter table public.intelligence_recommendations enable row level security;
-- A recommendation is visible only to who may see both products it speaks about.
create policy intelligence_recommendations_select_both_products on public.intelligence_recommendations for select to authenticated
  using (public.can_access_product(product_id) and (related_product_id is null or public.can_access_product(related_product_id)));
create policy intelligence_recommendations_insert_editors on public.intelligence_recommendations for insert to authenticated
  with check (public.can_edit_product(product_id) and (related_product_id is null or public.can_access_product(related_product_id)));
create policy intelligence_recommendations_update_editors on public.intelligence_recommendations for update to authenticated
  using (public.can_edit_product(product_id) and (related_product_id is null or public.can_access_product(related_product_id)))
  with check (public.can_edit_product(product_id) and (related_product_id is null or public.can_access_product(related_product_id)));
create trigger intelligence_recommendations_updated_at before update on public.intelligence_recommendations for each row execute function public.set_updated_at();

-- Audit without the analysis payload: who, when, which pair, which status.
create or replace function public.audit_intelligence() returns trigger language plpgsql security definer set search_path = public as $$
declare _j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (actor_id, table_name, action, row_id, product_id, old_data, new_data)
  values (auth.uid(), tg_table_name, tg_op, _j->>'id', public.try_uuid(_j->>'product_id'),
    case when tg_op = 'UPDATE' then jsonb_build_object('status', old.status, 'score', old.score) else null end,
    jsonb_build_object('kind', _j->'kind', 'related_product_id', _j->'related_product_id', 'status', _j->'status', 'score', _j->'score',
      'source', _j->'source', 'decision_reason', _j->'decision_reason'));
  return null;
end $$;
revoke execute on function public.audit_intelligence() from public, anon, authenticated;
create trigger audit_intelligence_recommendations after insert or update or delete on public.intelligence_recommendations
  for each row execute function public.audit_intelligence();

-- Products waiting for a new analysis. Filled only by triggers.
create table public.intelligence_queue (
  product_id uuid primary key references public.products(id) on delete cascade,
  reason text not null,
  attempts smallint not null default 0,
  last_error text,
  queued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update, delete on public.intelligence_queue to authenticated;
grant all on public.intelligence_queue to service_role;
alter table public.intelligence_queue enable row level security;
create policy intelligence_queue_select_readers on public.intelligence_queue for select to authenticated using (public.can_access_product(product_id));
create policy intelligence_queue_update_editors on public.intelligence_queue for update to authenticated
  using (public.can_edit_product(product_id)) with check (public.can_edit_product(product_id));
create policy intelligence_queue_delete_editors on public.intelligence_queue for delete to authenticated using (public.can_edit_product(product_id));
create trigger intelligence_queue_updated_at before update on public.intelligence_queue for each row execute function public.set_updated_at();

create or replace function public.enqueue_intelligence(_product_id uuid, _reason text) returns void language sql security definer set search_path = public as $$
  insert into public.intelligence_queue (product_id, reason) values (_product_id, _reason)
  on conflict (product_id) do update set reason = excluded.reason, queued_at = now(), attempts = 0, last_error = null;
$$;
revoke execute on function public.enqueue_intelligence(uuid, text) from public, anon, authenticated;

create or replace function public.queue_intelligence_on_product() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.enqueue_intelligence(new.id, 'Produto cadastrado');
  elsif new.deleted_at is distinct from old.deleted_at then
    perform public.enqueue_intelligence(new.id, 'Produto descontinuado ou restaurado');
  elsif new.lifecycle_stage is distinct from old.lifecycle_stage then
    perform public.enqueue_intelligence(new.id, 'Estágio do produto alterado');
  elsif new.name is distinct from old.name or new.category is distinct from old.category
     or new.business_unit_id is distinct from old.business_unit_id or new.priority is distinct from old.priority then
    perform public.enqueue_intelligence(new.id, 'Dados do produto alterados');
  end if;
  return null;
end $$;
revoke execute on function public.queue_intelligence_on_product() from public, anon, authenticated;
create trigger queue_intelligence_products after insert or update on public.products for each row execute function public.queue_intelligence_on_product();

-- Only changes to the fields the analysis reads put the product back in the queue.
create or replace function public.queue_intelligence_on_data() returns trigger language plpgsql security definer set search_path = public as $$
declare _keys text[] := array['sheets','audience','revenue','entry','type','plans','insights','bu'];
  _k text; _changed boolean := false;
begin
  if new.slice = 'core' then
    if tg_op = 'INSERT' then
      _changed := coalesce(new.data->'sheets', '{}'::jsonb) <> '{}'::jsonb or jsonb_array_length(coalesce(new.data->'audience', '[]'::jsonb)) > 0;
    else
      foreach _k in array _keys loop
        if (old.data->_k) is distinct from (new.data->_k) then _changed := true; exit; end if;
      end loop;
    end if;
    if _changed then perform public.enqueue_intelligence(new.product_id, 'Informações estratégicas atualizadas'); end if;
  elsif new.slice in ('links','opps','risks') then
    if tg_op = 'INSERT' or old.data is distinct from new.data then
      perform public.enqueue_intelligence(new.product_id, case new.slice when 'links' then 'Conexões alteradas' when 'opps' then 'Oportunidades alteradas' else 'Riscos e dependências alterados' end);
    end if;
  end if;
  return null;
end $$;
revoke execute on function public.queue_intelligence_on_data() from public, anon, authenticated;
create trigger queue_intelligence_product_data after insert or update on public.product_data for each row execute function public.queue_intelligence_on_data();