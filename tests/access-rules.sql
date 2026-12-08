-- Access-rule checks for the Product Launch Hub.
-- Run as the database owner with the id of any existing account in `u`; its roles are set aside inside the rolled-back block.
-- Every change is rolled back: the block always ends by raising. Success ends with ALL_ACCESS_CHECKS_PASSED.
do $$
declare
  u uuid := '00000000-0000-0000-0000-000000000000'; -- replace with the test account id
  c2 uuid; c1 uuid; c3 uuid; n int; ok boolean;
begin
  select id into c2 from public.products where short_name = 'Reforma Tributária';   -- C2
  select id into c1 from public.products where short_name = 'Créditos Fiscais';     -- C1
  select id into c3 from public.products where short_name = 'Recebíveis';           -- C3
  delete from public.user_roles where user_id = u; delete from public.product_members where user_id = u;
  update public.user_clearances set level = 0 where user_id = u;
  insert into public.product_data (product_id, slice, data) values (c2, 'acts', '[]'), (c3, 'acts', '[]') on conflict (product_id, slice) do nothing;
  insert into public.hub_shared (key, data) values ('team', '[]') on conflict (key) do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- 1. account without a role sees no business data
  execute 'set local role authenticated';
  select count(*) into n from public.products;      if n <> 0 then raise exception 'FAIL 1a: no-role user sees % products', n; end if;
  select count(*) into n from public.departments;   if n <> 0 then raise exception 'FAIL 1b: no-role user sees departments'; end if;
  select count(*) into n from public.profiles;      if n <> 1 then raise exception 'FAIL 1c: expected only own profile, got %', n; end if;
  select count(*) into n from public.product_data;  if n <> 0 then raise exception 'FAIL 1d: no-role user reads product content'; end if;
  select count(*) into n from public.hub_shared;    if n <> 0 then raise exception 'FAIL 1e: no-role user reads shared hub data'; end if;
  -- 2. nobody can grant themselves a role
  ok := false; begin insert into public.user_roles (user_id, role) values (u, 'superadmin'); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 2: self role escalation allowed'; end if;
  -- 3. own profile: name yes, department no
  update public.profiles set nome = 'Teste' where id = u; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL 3a: cannot edit own name'; end if;
  ok := false; begin update public.profiles set department_id = (select id from public.departments limit 1) where id = u;
    if (select department_id from public.profiles where id = u) is null then ok := true; end if; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 3b: user changed own department'; end if;
  -- 4. own clearance cannot be raised
  begin update public.user_clearances set level = 4 where user_id = u; exception when others then null; end;
  if public.current_clearance() <> 0 then raise exception 'FAIL 4: user raised own clearance'; end if;

  -- colaborador, clearance C2, member of C2 and C3 products, expired member of a C1 product
  execute 'reset role';
  insert into public.user_roles (user_id, role) values (u, 'colaborador');
  update public.user_clearances set level = 2 where user_id = u;
  insert into public.product_members (product_id, user_id, member_role) values (c2, u, 'leitor'), (c3, u, 'leitor');
  insert into public.product_members (product_id, user_id, member_role, valid_until) values (c1, u, 'leitor', now() - interval '1 day');
  execute 'set local role authenticated';
  -- 5. sees only the product within clearance with an active membership
  select count(*) into n from public.products;                     if n <> 1 then raise exception 'FAIL 5a: expected 1 visible product, got %', n; end if;
  select count(*) into n from public.products where id = c2;       if n <> 1 then raise exception 'FAIL 5b: member cannot see C2 product'; end if;
  select count(*) into n from public.products where id = c3;       if n <> 0 then raise exception 'FAIL 5c: C3 product visible to C2 user'; end if;
  select count(*) into n from public.products where id = c1;       if n <> 0 then raise exception 'FAIL 5d: expired membership still grants access'; end if;
  -- 6. audit log hidden, and reader cannot edit or create products
  select count(*) into n from public.audit_log;                    if n <> 0 then raise exception 'FAIL 6a: colaborador reads audit log'; end if;
  update public.products set name = 'x' where id = c2; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL 6b: reader edited product'; end if;
  ok := false; begin insert into public.products (name, category, classification, created_by) values ('x', 'consultoria', 0, u); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 6c: colaborador created a product'; end if;
  ok := false; begin insert into public.user_roles (user_id, role) values (gen_random_uuid(), 'diretoria'); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 6d: colaborador granted a role'; end if;
  -- 6e-6i. product content follows the product: readable within clearance and membership, never writable by a reader
  select count(*) into n from public.product_data where product_id = c2; if n < 1 then raise exception 'FAIL 6e: member cannot read content of own product'; end if;
  select count(*) into n from public.product_data where product_id <> c2; if n <> 0 then raise exception 'FAIL 6f: content of other products visible'; end if;
  update public.product_data set data = '[1]' where product_id = c2; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL 6g: reader changed product content'; end if;
  ok := false; begin insert into public.product_data (product_id, slice, data) values (c2, 'risks', '[]') on conflict (product_id, slice) do update set data = excluded.data; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 6h: reader wrote product content'; end if;
  select count(*) into n from public.hub_shared; if n < 1 then raise exception 'FAIL 6i: active user cannot read shared hub data'; end if;
  ok := false; begin insert into public.hub_shared (key, data) values ('settings', '{}') on conflict (key) do update set data = excluded.data; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 6j: colaborador wrote shared hub data'; end if;
  ok := false; begin perform public.load_demo_workspace('{}'::jsonb); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 6k: colaborador loaded demo content'; end if;

  -- 7. audit log is append-only even for the database owner
  execute 'reset role';
  ok := false; begin update public.audit_log set action = 'DELETE' where id = (select max(id) from public.audit_log); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 7a: audit log row updated'; end if;
  ok := false; begin delete from public.audit_log where id = (select max(id) from public.audit_log); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 7b: audit log row deleted'; end if;
  select count(*) into n from public.audit_log where table_name = 'user_roles' and row_id is not null and new_data->>'user_id' = u::text;
  if n < 1 then raise exception 'FAIL 7c: role grant was not audited'; end if;

  -- superadmin with full clearance: reads everything, cannot edit or approve business data, cannot change own roles
  delete from public.user_roles where user_id = u; delete from public.product_members where user_id = u;
  insert into public.user_roles (user_id, role) values (u, 'superadmin');
  update public.user_clearances set level = 4 where user_id = u;
  execute 'set local role authenticated';
  select count(*) into n from public.products where is_demo;       if n <> 7 then raise exception 'FAIL 8a: superadmin sees % of 7 demo products', n; end if;
  update public.products set health = 'saudavel' where id = c3; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL 8b: superadmin edited business data'; end if;
  ok := false; begin insert into public.products (name, category, classification, created_by) values ('x', 'consultoria', 0, u); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 8c: superadmin created a product'; end if;
  ok := false; begin insert into public.user_roles (user_id, role) values (u, 'diretoria'); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 8d: superadmin granted itself diretoria'; end if;
  -- 8e-8h. superadmin reads content, cannot change it, and the demo loader never overwrites
  update public.product_data set data = '[1]' where product_id = c3; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL 8e: superadmin changed product content'; end if;
  ok := false; begin insert into public.product_data (product_id, slice, data) values (c3, 'stake', '[]') on conflict (product_id, slice) do update set data = excluded.data; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 8f: superadmin wrote product content'; end if;
  perform public.load_demo_workspace(jsonb_build_object('products', jsonb_build_object(c3::text, jsonb_build_object('acts', '["overwritten"]'::jsonb))));
  if (select data from public.product_data where product_id = c3 and slice = 'acts') = '["overwritten"]'::jsonb then raise exception 'FAIL 8g: demo loader overwrote existing content'; end if;
  execute 'reset role';
  select count(*) into n from public.audit_log where table_name = 'product_data' and product_id = c3 and new_data ? 'bytes';
  if n < 1 then raise exception 'FAIL 8h: product content write was not audited'; end if;
  execute 'set local role authenticated';

  -- gestão de produto with clearance C1: creates within clearance and becomes the responsible member
  execute 'reset role';
  delete from public.user_roles where user_id = u; insert into public.user_roles (user_id, role) values (u, 'gestao_produto');
  update public.user_clearances set level = 1 where user_id = u;
  execute 'set local role authenticated';
  insert into public.products (id, name, category, classification, created_by) values ('99999999-0000-4000-8000-000000000001', 'Produto de teste', 'consultoria', 1, u);
  select count(*) into n from public.products where id = '99999999-0000-4000-8000-000000000001'; if n <> 1 then raise exception 'FAIL 9a: creator cannot see own product'; end if;
  update public.products set health = 'atencao' where id = '99999999-0000-4000-8000-000000000001'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL 9b: responsible member cannot edit'; end if;
  ok := false; begin insert into public.products (name, category, classification, created_by) values ('x', 'consultoria', 3, u); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 9c: created a product above own clearance'; end if;
  insert into public.product_data (product_id, slice, data) values ('99999999-0000-4000-8000-000000000001', 'acts', '[{"id":"a"}]') on conflict (product_id, slice) do update set data = excluded.data;
  insert into public.product_data (product_id, slice, data) values ('99999999-0000-4000-8000-000000000001', 'acts', '[{"id":"b"}]') on conflict (product_id, slice) do update set data = excluded.data;
  select count(*) into n from public.product_data where product_id = '99999999-0000-4000-8000-000000000001' and data = '[{"id":"b"}]'::jsonb and updated_by = u;
  if n <> 1 then raise exception 'FAIL 9e: responsible member cannot save product content'; end if;
  insert into public.hub_shared (key, data) values ('settings', '{"company":"x"}') on conflict (key) do update set data = excluded.data;
  select count(*) into n from public.hub_shared where key = 'settings' and data = '{"company":"x"}'::jsonb; if n <> 1 then raise exception 'FAIL 9f: gestão de produto cannot save shared hub data'; end if;
  select count(*) into n from public.products where is_demo;       if n <> 0 then raise exception 'FAIL 9d: non-member sees demo products'; end if;

  -- 10. signed-out visitors have no table access at all
  execute 'reset role'; execute 'set local role anon';
  ok := false; begin select count(*) into n from public.products; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 10: anon can read products'; end if;
  ok := false; begin select count(*) into n from public.product_data; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 10b: anon can read product content'; end if;
  execute 'reset role';

  raise exception 'ALL_ACCESS_CHECKS_PASSED';
end $$;
