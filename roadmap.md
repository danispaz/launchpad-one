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

- [ ] Stage 1: potential total split by validation status; opportunities linked to connections; product intelligence profile and readiness
- [ ] Stage 2: internal rule engine, re-analysis queue (database triggers), recommendations with evidence, score and confidence, shown in the existing matrix; evaluate / convert / discard with reason
- [ ] AI use policy by classification level (C0 allowed, C1 only with corporate authorization, C2 blocked with per-product exceptions, C3/C4 always blocked), controlled only by administrators; sanitization before anything is sent
- [ ] AI administration: authorized providers, levels, products, fields, per-product switch, consumption limits, revocation, processing history and audit of what was sent
- [ ] Stage 3: semantic analysis and portfolio assistant through the AI gateway, only within the policy and, until corporate authorization, only on fictitious data
- [ ] Unattended periodic analysis (today the queue is processed while an editor has the screen open)
- [ ] Editable score weights and rule switches on a settings screen
