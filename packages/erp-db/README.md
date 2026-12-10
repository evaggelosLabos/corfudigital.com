# ERP PostgreSQL foundation

This package holds the first production-oriented data boundary for the ERP:

- `migrations/0001_initial_platform.sql` creates organizations, branches, memberships, customers, suppliers, catalog, staff, fleet, transfer bookings, restaurant reservations/orders, kitchen tickets, POS registers and shifts, cash movements, inventory movements, sales documents, payments, and audit events. `migrations/0002_sales_document_lines.sql` adds sales-document source provenance, counterpart fields, AADE MARK uniqueness, and document lines. `migrations/0003_work_management.sql` adds branch- and sector-scoped work orders and appointments for service businesses. `migrations/0004_accommodation.sql` adds branch-scoped rooms and guest stays with housekeeping and operational status. `migrations/0005_procurement.sql` adds supplier purchase orders, lines, idempotent stock receipts, and branch-scoped RLS. `migrations/0006_vehicle_tracking.sql` adds paired driver devices and latest vehicle positions. `migrations/0007_partner_messaging.sql` adds branch-scoped partner chats and token-scoped hotel/agency portals.
- Tenant tables use organization and branch context through PostgreSQL row-level security (RLS). Payments, inventory, cash, kitchen ticket lines and audit records are append-only; corrections should be represented by reversal or adjustment records.
- `src/index.ts` wraps a PostgreSQL client in a transaction, checks active membership and branch access, sets transaction-local RLS context, and rolls back on failures.
- The package uses the `pg` pool in `src/pool.ts` and expects a server-only `ERP_DATABASE_URL`.

## Runtime requirements

Apply the SQL migration with an administrative migration account, for example:

```powershell
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0001_initial_platform.sql
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0002_sales_document_lines.sql
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0003_work_management.sql
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0004_accommodation.sql
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0005_procurement.sql
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0006_vehicle_tracking.sql
psql $env:ERP_DATABASE_URL -v ON_ERROR_STOP=1 -f packages/erp-db/migrations/0007_partner_messaging.sql
```

The app must use a separate PostgreSQL role that does not own the tables and does not have `BYPASSRLS` or superuser privileges. Grant only the table and sequence operations the API needs. Keep migration and organization-provisioning credentials out of the web runtime.

Every API call must resolve `TenantIdentity` from a verified server-side session and use `withTenantTransaction`; never accept `organizationId`, `branchId`, `userId`, or role as trusted browser input. Branch-scoped memberships must request an assigned branch; only owner/admin memberships can request organization-wide scope. RLS context uses transaction-local `app.organization_id`, `app.branch_id`, `app.user_id`, and `app.role` settings, so queries must not escape the callback transaction. Organization onboarding requires a separately controlled provisioning path because a new organization has no existing RLS membership.

## Current limitation

Tenant-aware APIs now cover restaurant tables, menu, photos, orders, waiter shifts/cash, customers, manual inventory movements, supplier purchase orders and receipts, sector-filtered work orders and appointments, and accommodation units and stays. Purchase order receipts post stock movements transactionally with a unique idempotency reference; accommodation supports room capacity and overlap validation, guest status transitions, housekeeping, and audit records. There is still no PostgreSQL server or production identity provider configured, so the migrations have not been applied and these flows have not been exercised against a live database. `seed/demo_local_only.sql` and `/api/auth/demo` are for isolated non-production use only. Restaurant orders leave `tax_total` unset because no verified Greek tax/myDATA calculation is connected. The schema and transaction boundary are not a live deployment.
