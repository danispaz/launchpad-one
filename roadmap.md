# Roadmap — Product Launch Hub

Target: the owner's HTML file, shown as-is inside the app (see AGENTS.md and project memory).

- [x] Remove the old app
- [x] Security foundation: roles, clearance, memberships, invitations, audit log, access-rule tests
- [x] Sign-in without e-mail confirmation (owner's request), password reset, two-step verification page, users and access administration
- [x] All 22 screens of the owner's file running at `/hub`, with content saved in the database per product
- [x] Fictitious example content loaded for the seven demo products (owner confirmed: keep fictitious)
- [x] Owner's account may edit (gestão de produto + responsible for the seven demo products, at her request); create, save, reload and delete of an activity checked end to end
- [x] The six sparse demo products filled with fictitious content on every screen (only empty fields, added items carry ids starting with `dx`); weekly report versions are left for the owner to publish
- [ ] Two-step verification confirmed with a real account (the automated session cannot enroll)
- [ ] Classification (C0–C4) of a product chosen from the hub's product form (today new products start at C1; changing it is not on any screen)

## Conexões e oportunidades — inteligência de portfólio (owner's brief of 09/12/2026)

Owner's later instruction: do not redesign the screen; recommendations feed the existing opportunity matrix (same layout, columns, filters).

- [x] Stage 1: potential split by validation status (discarded out, "a estimar" counted apart, estimate from premises); opportunities linked to connections; product profile and readiness ("Informações insuficientes para a análise")
- [x] Stage 2: internal rule engine, re-analysis queue (database triggers), recommendations with evidence, score, coverage and confidence shown as rows of the existing matrix and dashed lines on the map; explain / evaluate / approve / ask information / convert to opportunity, connection or activity / postpone / discard with reason; no duplicates, discarded ones return only when the information changes
- [x] AI use policy by classification level and sanitization (`src/lib/ai-policy.ts`, tested); Administração > Inteligência artificial: provider, levels, fields, per-product switch, limits, revoke, processing history (empty until the AI layer exists)
- [ ] Stage 3: semantic analysis and portfolio assistant through the AI gateway, only within the policy and, until corporate authorization, only on fictitious data
- [ ] Unattended periodic analysis (today the queue is processed while an editor has the screen open)
- [ ] Editable score weights and rule switches on a settings screen
- [ ] Journey view, gaps/overlaps view and intelligence history as separate views: in the brief, but held back by the owner's "do not redesign"; ask before adding
- [ ] `tests/access-rules.sql` full run (only the new-table checks were run on 09/12/2026; the older checks depend on the seven removed demo products still existing as soft-deleted rows)
- [ ] Changes made by another editor while Conexões stays open only show as "na fila" (the screen holds an older copy of the products); they are analysed after a reload
