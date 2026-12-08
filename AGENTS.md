# Project rules

- Authorization lives in the database (RLS with `has_role`, `can_access`, `can_edit`, `can_manage_members`); screens only hide what the database would refuse. Why: UI checks are not a security boundary.
- Roles are only in `public.user_roles`; never add a role or permission column to `profiles`. Why: prevents privilege escalation.
- Every product-scoped table carries `product_id` and `classification` and its policies call `can_access` / `can_edit`. Why: one access rule for all modules.
- Every business or access table gets the `audit_row()` trigger; `audit_log` has no write path for any role. Why: append-only audit trail.
- New accounts require a row in `access_invites` (enforced by the signup trigger, switchable only through `app_settings.signup_requires_invite`). Why: sign-up is closed.
- Schema changes go through `lov_database--migration`; never hand-edit `drizzle/`. `tests/access-rules.sql` is the access-rule test: update it with every policy change and run it as the database owner (it rolls itself back and must end with `ALL_ACCESS_CHECKS_PASSED`).
- Signed-in pages live under `src/routes/_authenticated/` (client-only gate, MFA step enforced there) and read data with query options from `src/lib/*.ts` via the browser client. Why: the session is in the browser and RLS applies per person.
- Product inserts never use `.select()` on the insert: the creator's membership is added by a trigger after the row exists. Why: RETURNING would fail the read rule.
- Colors only through tokens in `src/styles.css` (`topbar`, `critical`, `primary-soft`, `chart-1..7`); `critical` (pink) is reserved for alerts and critical counts. Why: owner's visual rules.
- Filters and search live in the URL through `parsePortfolioSearch`-style `validateSearch` functions with every field optional.
- Unbuilt modules route to `/modulos/$slug`; when a module is built, give it its own route and switch its entry in `src/components/layout/nav.ts` to `kind: "route"`.
