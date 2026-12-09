create or replace function public.ai_processing_log_immutable() returns trigger language plpgsql set search_path = public as $$
begin
  -- A removed product or account only clears its reference here (fired from the foreign key, one trigger level deeper).
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then return new; end if;
  raise exception 'ai_processing_log is append-only' using errcode = '42501';
end $$;