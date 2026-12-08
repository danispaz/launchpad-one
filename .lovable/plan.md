# Product Launch Hub — phased plan

## What I confirmed in the project today

- The app talks to an external Supabase project wired by hand (address and public key in the project settings file). Lovable does not manage it, and I could not reach it from here, so the live database rules below are read from the repository, not from the live database.
- Repository rules match your report: roles sit in `profiles.role`; "Users can update own profile" has no column restriction, so a user can change their own role; "Public profiles are viewable by everyone" and activity_log "Viewable by everyone" use `USING (true)` with no role restriction, so signed-out visitors are included.
- Every other rule decides access by reading `profiles.role` (executive / product / team).
- The repository only describes 12 tables. The app uses about 25 (products, releases, release_items, permissoes, perfis_acesso, recursos, marketing_*, task_history, task_comments, launch_briefings, product_lifecycle_history...). Those were created outside the repository, so their rules are unknown.
- User creation and role changes go through a backend function called `bright-handler` whose code is not in the repository.
- Task attachments are stored with public links (`getPublicUrl` on `task-attachments`).
- The screens `users`, `products`, `launches` decide what to show by reading `profiles.role` in the browser.

## Decision needed: keep external Supabase or move to Lovable Cloud

Recommendation: move to Lovable Cloud, starting with a clean database.

| | Keep external Supabase | Move to Lovable Cloud |
|---|---|---|
| Going live | Database changes apply at once to the published app, before you publish. The published screens still read `profiles.role`, so phase 1 would change or break the live app immediately. | New, separate database. The published app keeps using the old one untouched until you publish. This is the only option that honours "nothing live until I publish". |
| Applying changes | I cannot run or check anything there. You would paste every SQL script by hand and I could not confirm the result. | I apply and test every rule myself, including automated access tests per role. |
| Unknown tables | 13+ tables with rules nobody has reviewed stay in place. | Schema rebuilt from scratch, deny by default, every table reviewed. |
| Data | Stays as is. | Existing rows are not carried over automatically. Since you want only fictitious demo data, I seed new data instead. Real records you want to keep would need an export from the old project. |
| Users | Keep passwords. | Accounts are recreated; each person sets a new password. |
| Cost / control | Your own Supabase bill and dashboard, full control. | Usage-based billing inside Lovable, no separate dashboard. |

Caveat with Cloud: the published app stays on the old, vulnerable database until you publish. Optional stopgap (your call, it takes effect immediately on the live app): I give you a short SQL script for the old project that blocks self role changes and limits profiles and activity_log to signed-in users, without breaking the current published screens.

Approving this plan means going with Lovable Cloud. If you prefer to stay external, reject and say so; phase 1 then becomes SQL scripts you run yourself, and they will hit the live app immediately.

## Assumption to confirm

The app already has both `products` and `launches` ("Projetos"). I will make `products` the portfolio record that receives the new fields (category, business unit, owner, sponsor, lifecycle stage, health, priority, launch date), and keep `launches` as launch projects inside a product. Tasks, risks, roadmap and briefings stay attached to their launch and gain a product link. If you would rather merge the two into one record, say so before phase 2.

## Phase 1 — Security foundation and new visual

1. Enable Lovable Cloud; rebuild the schema for all tables the app uses, deny by default, explicit select / insert / update / delete rules per table, signed-out visitors get nothing.
2. Roles in a separate `user_roles` table: superadmin, diretoria, gestao_produto, gestor_departamento, colaborador, observador, convidado_externo. `has_role()` security-definer function; every rule uses it. Mapping from today: executive → diretoria, product → gestao_produto, marketing / sales / engineering → colaborador in that department, viewer → observador.
3. superadmin manages users, roles and settings but has no business approval authority; approvals (Go/No-Go, decisions) require diretoria.
4. Profiles: users read their own profile and a limited directory (name, department, no email) of people they share a product with; they update only name, avatar and preferences. Role, clearance and department change only through superadmin.
5. Classification C0–C4 on products, launches, tasks, risks, decisions and documents (children inherit the product level by default and can be raised). Each user gets a clearance level; `product_members` with role in product and `valid_until`. One function `can_access(product_id, classification)` used by every rule: classification ≤ clearance and active membership, or diretoria / superadmin.
6. `audit_log`: written only by database triggers on all sensitive tables (who, what, before / after, when). No update or delete permission for any role, plus a trigger that rejects them. Readable by superadmin and diretoria. Replaces the open activity_log.
7. Replace `bright-handler` with server-side user administration that checks the caller's role; no service key in the browser.
8. Attachments move to a private bucket with short-lived signed links.
9. MFA page (TOTP): enrol with QR code, verify, remove; sign-in asks for the code when enrolled. First step is to confirm TOTP is available on this project's sign-in.
10. Screens stop reading `profiles.role`; a single permissions source comes from the database. The existing permission matrix (perfis / recursos / permissoes) is kept for menu visibility and remapped to the new roles; the database remains the authority.
11. Automated access tests: one per rule (self role change denied, signed-out read denied, C3 row hidden from C2 user, expired membership hidden, non-member hidden, audit rows cannot be changed, superadmin cannot approve).
12. Visual: black top bar #121212 across the full width (menu toggle, logo, "Product Launch Hub | Central de Produtos", search, primary button); white collapsible sidebar, active item #EDEDED with bold text; page background #F5F5F5; white cards radius 10px; primary teal #13A89E; pink #FE2C55 only for notification badges and critical counts; chart palette teal / yellow #F7B500 / blue #2463EB; KPI card pattern with "vs. período anterior"; Inter, Lucide, dense tables and tabs, no gradients or emojis. Done through the theme tokens so all existing screens follow.
13. Fictitious seed data for existing modules, with a visible "Dados demonstrativos" label.

## Phase 2 — Product model and portfolio

Product fields and the 7 lifecycle stages (existing lifecycle history is kept and remapped); Visão geral (KPIs, donut by stage, upcoming launches, pending decisions, overdue critical tasks, filterable portfolio table); Calendário; Roadmap consolidado with product / business unit / stage / owner filters; Plano de atividades reusing the current task table, kanban and timeline.

## Phase 3 — Governance and reporting

Riscos e dependências with impact × probability heatmap (extends current risks); Decisões estratégicas; Stakeholders; Launch Readiness (weighted dimensions, critical items block Go/No-Go, approval by diretoria); Status Report (executive summary, 9 workstreams, weekly versions, comparison, print layout); Indicadores; Histórico (reads audit_log).

## Phase 4 — Strategy and commercial

Estratégia e visão; Discovery e mercado (TAM / SAM / SOM, competitors, SWOT, insights linked to decisions); Modelagem comercial; Precificação (price / margin / break-even simulator, 3 scenarios); Go-to-Market (pre / launch / post, absorbing the current Marketing module); Conexões e oportunidades (relationship graph, opportunity matrix).

## Phase 5 — Administration, documents and sharing

Administração (users, departments, groups, roles, editable permission matrix, access requests, sessions, audit logs, "preview as user"); Documentação (private storage, signed links, classification); secure sharing (bound to a recipient, expiring, revocable, read-only, watermark); Presentation Mode.

## What goes live when

- Screens and app code: only when you publish.
- Database changes: immediately, but on the new Cloud database, which the published app does not use until you publish.
- I will not publish at any point.

## Technical details

- Enum `app_role`; `user_roles(user_id, role)` unique pair; `has_role(uuid, app_role)` SECURITY DEFINER with `search_path = public`, execute revoked from anon; every policy `TO authenticated`.
- `user_clearance(user_id, level smallint 0–4)`, `product_members(product_id, user_id, member_role, valid_until)`; `can_access(product_id, classification)` SECURITY DEFINER to avoid recursive policies.
- Grants declared per table in the same migration as the table; anon receives no grants.
- Profile updates through column-level grants (nome, avatar, preferences) rather than a broad UPDATE.
- Audit trigger function `audit_row()` attached AFTER INSERT / UPDATE / DELETE; `audit_log` has INSERT revoked from clients too.
- Existing hooks (`useLaunches`, `useRisks`, `useRoadmap`, `useTeams`, task mutations) keep their shape; only the client import and role lookups change.
- Tests live beside the project's tests and run against the Cloud database with one test user per role.

## Optional ideas

- Require an MFA-verified session to read C3 / C4 rows.
- Automatic session timeout for convidado_externo.
