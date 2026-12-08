alter table public.hub_shared drop constraint hub_shared_key_check;
alter table public.hub_shared add constraint hub_shared_key_check check (key in ('team','settings','history','opps'));