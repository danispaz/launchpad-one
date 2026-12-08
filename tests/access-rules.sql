-- Access-rule checks for the Product Launch Hub.
-- Run as the database owner with :uid replaced by the id of an existing account that has no roles.
-- Every change is rolled back: the block always ends by raising. Success ends with ALL_ACCESS_CHECKS_PASSED.
do $$
declare
  u uuid := '00000000-0000-0000-0000-000000000000'; -- replace with the test account id
  c2 uuid; c1 uuid; c3 uuid; n int; ok boolean;
begin
  select id into c2 from public.products where short_name = 'Reforma Tributária';   -- C2
  select id into c1 from public.products where short_name = 'Créditos Fiscais';     -- C1
  select id into c3 from public.products where short_name = 'Recebíveis';           -- C3
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- 1. account without a role sees no business data
  execute 'set local role authenticated';
  select count(*) into n from public.products;      if n <> 0 then raise exception 'FAIL 1a: no-role user sees % products', n; end if;
  select count(*) into n from public.departments;   if n <> 0 then raise exception 'FAIL 1b: no-role user sees departments'; end if;
  select count(*) into n from public.profiles;      if n <> 1 then raise exception 'FAIL 1c: expected only own profile, got %', n; end if;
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
  select count(*) into n from public.products where is_demo;       if n <> 0 then raise exception 'FAIL 9d: non-member sees demo products'; end if;

  -- 10. signed-out visitors have no table access at all
  execute 'reset role'; execute 'set local role anon';
  ok := false; begin select count(*) into n from public.products; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL 10: anon can read products'; end if;
  execute 'reset role';

  raise exception 'ALL_ACCESS_CHECKS_PASSED';
end $$;
