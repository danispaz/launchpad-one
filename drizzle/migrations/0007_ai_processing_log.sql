create table public.ai_processing_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  related_product_id uuid references public.products(id) on delete set null,
  purpose text not null check (purpose in ('analise_semantica','assistente','teste')),
  provider text not null,
  model text,
  classification smallint not null check (classification between 0 and 4),
  fields jsonb not null default '[]'::jsonb,
  chars_sent integer not null default 0 check (chars_sent >= 0),
  removed_items integer not null default 0 check (removed_items >= 0),
  status text not null check (status in ('enviado','bloqueado','falha')),
  detail text,
  tokens_in integer,
  tokens_out integer,
  cost_usd numeric(12,6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_processing_log_created_idx on public.ai_processing_log (created_at desc);
create index ai_processing_log_actor_idx on public.ai_processing_log (actor_id);
create index ai_processing_log_product_idx on public.ai_processing_log (product_id);
create index ai_processing_log_related_idx on public.ai_processing_log (related_product_id);
grant select on public.ai_processing_log to authenticated;
grant all on public.ai_processing_log to service_role;
alter table public.ai_processing_log enable row level security;
create policy ai_processing_log_select_admin on public.ai_processing_log for select to authenticated
  using (public.has_role(auth.uid(), 'superadmin') or public.has_role(auth.uid(), 'diretoria'));
-- Append-only, like the audit log: no role changes or removes a line.
create or replace function public.ai_processing_log_immutable() returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'ai_processing_log is append-only' using errcode = '42501';
end $$;
create trigger ai_processing_log_no_change before update or delete on public.ai_processing_log
  for each row execute function public.ai_processing_log_immutable();