
delete from public.products where is_demo = true;
delete from public.business_units where id in (
  '10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000006');

alter table public.products drop constraint products_category_check;
alter table public.products drop constraint products_health_check;
alter table public.products alter column health set default 'saudavel';
alter table public.products add constraint products_category_check check (category in ('produto_digital','servico_profissional','consultoria','solucao_financeira'));
alter table public.products add constraint products_health_check check (health in ('saudavel','atencao','critico'));
alter table public.products add column short_name text check (short_name is null or length(short_name) <= 40);

insert into public.business_units (id, name) values
  ('20000000-0000-4000-8000-000000000001', 'Inteligência de Dados'),
  ('20000000-0000-4000-8000-000000000002', 'Gestão Tributária'),
  ('20000000-0000-4000-8000-000000000003', 'Contabilidade'),
  ('20000000-0000-4000-8000-000000000004', 'Consultoria'),
  ('20000000-0000-4000-8000-000000000005', 'Jurídico'),
  ('20000000-0000-4000-8000-000000000006', 'Soluções Financeiras'),
  ('20000000-0000-4000-8000-000000000007', 'Tecnologia');

insert into public.products (name, short_name, summary, category, business_unit_id, owner_display, sponsor_display, lifecycle_stage, health, priority, launch_date, classification, is_demo) values
  ('Plataforma de Inteligência Logística', 'Intel. Logística', 'Plataforma de dados para decisões de frete e operação logística.', 'produto_digital', '20000000-0000-4000-8000-000000000001', 'Ana Ribeiro', 'Carlos Mota', 'desenvolvimento', 'atencao', 'critica', date '2027-03-15', 2, true),
  ('Recuperação de Créditos Fiscais para Transportadoras', 'Créditos Fiscais', 'Serviço de levantamento e recuperação de créditos fiscais com remuneração por êxito.', 'servico_profissional', '20000000-0000-4000-8000-000000000002', 'Carla Mendes', 'Carlos Mota', 'preparacao_comercial', 'saudavel', 'alta', date '2027-01-18', 1, true),
  ('BPO Contábil para o Agro', 'BPO Contábil', 'Terceirização contábil recorrente para produtores e transportadoras.', 'servico_profissional', '20000000-0000-4000-8000-000000000003', 'Felipe Rocha', 'Carlos Mota', 'lancado', 'saudavel', 'media', date '2026-06-15', 0, true),
  ('Consultoria Reforma Tributária', 'Reforma Tributária', 'Projeto de adequação à reforma tributária para empresas do setor.', 'consultoria', '20000000-0000-4000-8000-000000000004', 'Renato Lima', 'Carlos Mota', 'pronto_para_lancamento', 'atencao', 'critica', date '2026-12-15', 2, true),
  ('Assessoria Jurídica em Contratos de Frete', 'Jurídico Frete', 'Assessoria recorrente na elaboração e revisão de contratos de frete.', 'servico_profissional', '20000000-0000-4000-8000-000000000005', 'Juliana Prado', 'Carlos Mota', 'discovery', 'saudavel', 'media', date '2027-05-10', 1, true),
  ('Antecipação de Recebíveis de Frete', 'Recebíveis', 'Solução financeira transacional de antecipação de recebíveis de frete.', 'solucao_financeira', '20000000-0000-4000-8000-000000000006', 'Marcos Viana', 'Carlos Mota', 'estruturacao', 'critico', 'alta', date '2027-06-21', 3, true),
  ('Consultoria Empresarial Empresa Demo', 'Consultoria Empresarial', 'Consultoria empresarial por projeto, em evolução contínua.', 'consultoria', '20000000-0000-4000-8000-000000000004', 'Renato Lima', 'Carlos Mota', 'em_evolucao', 'saudavel', 'media', date '2025-03-03', 1, true);
