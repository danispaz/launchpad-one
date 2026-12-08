# Product Launch Hub — phased plan (clean slate)

## Starting point

- Nothing from the old app is kept: no old tables, data, users, `bright-handler` function, permission matrix, or screens.
- Lovable Cloud with a brand-new database, designed from scratch around the security model and product model you described.
- Fictitious data only, labeled "Dados demonstrativos". UI in Brazilian Portuguese.
- I will not publish. The currently published app keeps running the old version on the old external database until you publish or unpublish it yourself; this plan does not touch that external project.

## Phase 0 — Clean-up

Remove from the codebase:
- all current pages (dashboard, products, launches, tasks, risks, roadmap, teams, marketing, permissoes, users, profile, settings, login);
- all data hooks, the permissions context, schemas and helpers tied to the old tables;
- the feature components (launches, products, tasks, marketing, permissoes, old layout, sidebar, top bar, badges);
- the old Supabase client, its address and key, the old migrations folder and `test_rls.sql`;
- packages only the old screens used.

Keep: the app scaffolding and the generic interface primitives (buttons, dialogs, tables, tabs, sheets, etc.), restyled in phase 1.

## Phase 1 — Security foundation and new visual

Security
1. Enable Lovable Cloud and email / password sign-in. Sign-up is closed: accounts are created by a superadmin. The first superadmin is granted to an email you give me when this phase starts.
2. Roles in a separate `user_roles` table: superadmin, diretoria, gestao_produto, gestor_departamento, colaborador, observador, convidado_externo. A `has_role()` security-definer function is the only way rules check roles.
3. superadmin is technical administration only (users, roles, settings) and has no business approval authority. Approvals (Go / No-Go, strategic decisions) require diretoria.
4. Profiles hold no role. A user reads their own profile and a limited directory (name, department, no email) of people who share a product with them, and updates only name, avatar and preferences. Clearance, department and roles change only through superadmin.
5. Classification C0 Compartilhável, C1 Uso interno, C2 Restrito, C3 Confidencial, C4 Estritamente confidencial on products, activities, risks, decisions and documents. Children inherit the product's level and can only be raised.
6. Each user has a clearance level and product memberships with `valid_until`. A row is returned only when classification ≤ clearance and the membership is active, or the user is diretoria / superadmin.
7. Deny by default on every table: signed-out visitors get nothing; separate explicit rules for read, create, edit and delete; all authorization in the database.
8. `audit_log` written only by database triggers (who, what, before / after, when). No edit or delete for anyone, enforced by permissions and by a trigger that rejects them. Readable by superadmin and diretoria.
9. User administration runs on the server and checks the caller's role. No service key in the browser.
10. Private file storage with short-lived signed links from day one.
11. MFA page (TOTP): enrol with QR code, verify, remove; sign-in asks for the code when enrolled. First step is confirming TOTP is available on this project's sign-in.
12. Automated access tests, one per rule: self role change denied; signed-out read denied; C3 row hidden from a C2 user; expired membership hidden; non-member hidden; audit rows cannot be edited or deleted; superadmin cannot approve; colaborador cannot grant roles.

Visual
13. Black top bar #121212 across the full width: menu toggle, logo, "Product Launch Hub | Central de Produtos", search, primary button.
14. White collapsible sidebar; active item on #EDEDED with bold text. Page background #F5F5F5. White cards, radius 10px.
15. Primary teal #13A89E for buttons, active tab underline, selected segmented buttons, progress bars; selected KPI card with teal border and #E9F7F6 background.
16. Pink #FE2C55 only for notification badges and critical counts. Chart palette teal #13A89E, yellow #F7B500, blue #2463EB.
17. KPI cards with big bold numbers and "vs. período anterior" deltas. Inter, Lucide icons, dense tables and tabs, no gradients, no emojis.

Deliverable of phase 1: sign-in, MFA page, the new shell with the full menu (modules not yet built show a "Em construção" page), a minimal products list and product page proving the access rules, minimal user and role administration, and seeded fictitious products.

## Phase 2 — Product model and portfolio

- Product record: category (tecnologia, consultoria, contabilidade, tributário, jurídico, financeiro), business unit, owner, executive sponsor, lifecycle stage (Estruturação, Discovery, Desenvolvimento, Preparação comercial, Pronto para lançamento, Lançado, Em evolução), health, strategic priority, launch date, classification.
- Visão geral: portfolio KPIs, donut by stage, upcoming launches, pending decisions, overdue critical tasks, filterable portfolio table.
- Calendário.
- Roadmap consolidado with product / business unit / stage / owner filters.
- Plano de atividades: table, kanban, timeline.

## Phase 3 — Governance and reporting

- Riscos e dependências with impact × probability heatmap.
- Decisões estratégicas (approval by diretoria).
- Stakeholders.
- Launch Readiness: weighted dimensions; critical items block Go / No-Go.
- Status Report: executive summary; workstreams Produto, Tecnologia, Operações, Comercial, Marketing, Jurídico, Financeiro, CX, Relacionamento; weekly versions and comparison; print layout.
- Indicadores.
- Histórico (reads the audit log).

## Phase 4 — Strategy and commercial

- Estratégia e visão.
- Discovery e mercado: TAM / SAM / SOM, competitors, SWOT, insights linked to decisions.
- Modelagem comercial.
- Precificação: interactive price / margin / break-even simulator with 3 scenarios.
- Go-to-Market: pre / launch / post.
- Conexões e oportunidades: product relationship graph and opportunity matrix.

## Phase 5 — Administration, documents and sharing

- Administração: users, departments, groups, roles, editable permission matrix, access requests, sessions, audit logs, permission preview for a user.
- Documentação: private storage, signed links, classification.
- Secure sharing: bound to a recipient, expiring, revocable, read-only, watermark.
- Presentation Mode.

## What goes live when

- Screens and app code: only when you publish.
- Database changes: immediately, but on the new Cloud database, which the published app does not use.

## Technical details

- Enum `app_role`; `user_roles(user_id, role)` unique pair; `has_role(uuid, app_role)` SECURITY DEFINER, `search_path = public`, execute revoked from anon; every policy `TO authenticated`.
- Core tables in phase 1: `profiles`, `user_roles`, `user_clearances(user_id, level 0–4)`, `departments`, `business_units`, `products`, `product_members(product_id, user_id, member_role, valid_until)`, `audit_log`. Later phases add `activities`, `risks`, `decisions`, `documents`, `stakeholders`, `status_reports`, `readiness_items`, `kpis`, `share_links` and the strategy / pricing tables, each with `product_id` and `classification`.
- `can_access(product_id, classification)` SECURITY DEFINER used by every product-scoped policy, avoiding recursive policies.
- UUID keys, `created_at` / `updated_at`, indexes on every foreign key; grants declared with each table; anon receives no grants.
- Profile edits through column-level grants rather than a broad UPDATE.
- `audit_row()` trigger AFTER INSERT / UPDATE / DELETE on all business and access tables; clients have no INSERT, UPDATE or DELETE on `audit_log`.
- Demo people (owners, sponsors, stakeholders) are seeded as fictitious directory records; login accounts for access tests are created through the normal account flow, one per role.
- Data access through cached queries with loading and error states on every page; forms validated before saving.

## Optional ideas

- Require an MFA-verified session to read C3 / C4 rows.
- Shorter session lifetime for convidado_externo.
