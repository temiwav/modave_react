# Admin access & super-admin bootstrap

## How admin access works

- `/admin/*` is gated by `RequireAdmin` → requires a signed-in Supabase
  session whose `profiles.role` is a staff tier
  (`manager`, `content_manager`, `admin`, `super_admin`).
- RLS enforces the same tiers at the database — a customer JWT gets zero
  rows; role escalation is blocked by `profiles` policies +
  `protect_profile_role` trigger; staff operations go through the
  `manage-staff` and `manage-provider-credentials` Edge Functions which
  re-verify the caller's role.
- Signing up on the site **never** grants admin access — every new account
  gets `role = 'customer'`.

## Permission matrix (enforced)

| Capability | manager | content_manager | admin | super_admin |
|---|---|---|---|---|
| Catalogue + content (products, categories, brands, banners, blog, FAQs) | ✓ | ✓ | ✓ | ✓ |
| Orders, customers, coupons, ads, notifications, settings | ✓ | — | ✓ | ✓ |
| Payment provider credentials, provider toggles | — | — | ✓ | ✓ |
| Staff role assignment | — | — | ✓ (not super_admin) | ✓ |
| Assign/revoke super_admin | — | — | — | ✓ |
| Audit log read | — | — | ✓ | ✓ |

## First super-admin (one-time, secure bootstrap)

There is deliberately **no public or automatic promotion path**. Do this
once from the Supabase Dashboard (service-side only):

1. **Create the account**: register through the site
   (`/register` with your real email) — or Dashboard → Authentication →
   Users → *Add user*. Use a strong password.
2. **Promote it**: Supabase Dashboard → **SQL Editor**, run:
   ```sql
   update public.profiles
      set role = 'super_admin'
    where email = 'you@yourdomain.com';
   ```
3. Sign in at `/admin/login` with that account — you land on the dashboard
   with full access. An `audit_logs` row is written whenever roles change
   through `assign_staff_role`; bootstrap writes via SQL are visible in the
   Dashboard's own logs.
4. **Then** create additional staff from Admin → Staff & roles (UI calls
   `manage-staff`; only `super_admin` can grant or revoke `super_admin`,
   and the last `super_admin` can never be demoted).

### Alternative bootstrap without dashboard access

Any service-side environment (Supabase CLI `supabase db query`, or psql
with the service connection string) can run the same `UPDATE`. Never run
it from frontend code — the service-role key must stay out of the app.

## Test customer account

To verify the customer side, register normally at `/register` (or
Dashboard → Authentication → Users → *Add user* with `email_confirm` on).
A `profiles` row is created automatically by the `handle_new_user` trigger.
Do **not** change its role — a customer must stay blocked from `/admin`
and all staff data.
