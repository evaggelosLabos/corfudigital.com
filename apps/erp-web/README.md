# Corfu Digital ERP workspace

This is the product shell for Corfu Digital's multi-industry ERP. Start it with `npm --workspace=erp-web run dev`; it opens on port 3001.

For production, start with `PORT=3020 NEXT_PUBLIC_BASE_PATH=/erp npm --workspace=erp-web run start` after building with the same base path.

The app has a local demo mode and an optional tenant API mode. Without an authenticated session and configured database, transfer bookings, reservations, accommodation units and stays, customer profiles, supplier contacts, purchase orders and receipts, internal sales drafts, inventory items and movements, work orders, client appointments, waiter PDA orders, menu photos, waiter shifts, and the editable demo floor layout stay in this browser's local storage. Operations records are separated by sector. When the tenant API is configured, these workflows use the tenant-scoped database.

## Product direction

Keep one shared business core and add sector packs instead of forking the product for each industry.

The initial domain contracts live in `packages/erp-core`: organization/branch scope, a scoped-record base, shared core entities, sector packs, transfer status transitions, restaurant menu/order/ticket types, and POS shift/cash types. `packages/erp-db` contains the PostgreSQL platform migration and a transaction wrapper that verifies membership before applying organization/branch RLS context. Hospitality now includes waiter profiles, separate waiter shifts, opening floats, cash-in/out/drop movements, close reconciliation, cash/card payment recording against an order, a waiter PDA, and kitchen-managed menu item photos. Photos can be uploaded as JPEG, PNG, or WebP up to 5 MB and appear on the waiter PDA menu. The local demo stores its menu and photos in the browser; tenant mode uses the shared database.

Server-side routes now exist for database health/session, transfer bookings and dispatch resources, customers, suppliers, purchase orders and stock receipts, inventory catalog and append-only stock movements, internal sales drafts, read-only AADE transmitted-document import, work orders and client appointments, accommodation rooms and stays, reservations, menu/photo/table reads and writes, restaurant shifts, cash movements, order payments, idempotent kitchen/bar ticket sending, bill requests, partner chats and token-scoped partner portals, and kitchen ticket progression. Purchase order receipts are idempotent and create stock ledger movements inside the same transaction. Accommodation stays validate room capacity and date conflicts, enforce check-in readiness and check-out housekeeping, and write audit events. Work orders and appointments have tenant-scoped persistence, status transitions, and audit events. The AADE importer calls only `RequestTransmittedDocs`; it never sends or cancels an invoice. Configure `AADE_MYDATA_USER_ID` and `AADE_MYDATA_SUBSCRIPTION_KEY` as server secrets after registering an API user in myDATA. To use tenant APIs, apply migrations `0001_initial_platform.sql` through `0007_partner_messaging.sql` plus the local-only seed, copy `.env.example` to `.env.local`, configure `ERP_DATABASE_URL` and a 32-byte `ERP_SESSION_SECRET`, then explicitly set `ERP_ENABLE_DEMO_LOGIN=true` on a non-production development instance and POST to `/api/auth/demo`. This creates a signed, HTTP-only local demo session; it is deliberately unavailable in production. A production identity provider is still required. Payment records in this preview only record declared tender and cash movement; they do not process a card transaction or issue a fiscal receipt. Internal sales drafts leave VAT at zero and are not fiscal documents. Restaurant order tax is explicitly unconfigured; do not use these endpoints for fiscal documents or live payments until verified Greek tax/myDATA rules are implemented.

For deployment at `corfudigital.com/erp`, set `NEXT_PUBLIC_BASE_PATH=/erp` at both build and runtime. Client API requests automatically use that prefix. Leave it empty for a root-mounted local development app.

- **Shared core:** organizations, branches, users and roles, customers, suppliers, catalog, bookings, work orders, documents, payments, stock movements, audit trail, notifications, reporting, and integrations.
- **Transfers and tourism:** quote-to-book, pickup manifests, flight and port arrivals, dispatch board, driver/vehicle assignment, capacity, route status, guest messaging, partner commissions, and settlement.
- **Fleet partner chat:** add hotel receptions, travel agents, and business contacts; send each one a private web chat link, exchange messages from the ERP, use quick replies, and deactivate or rotate links when access changes. Partner links only expose their own conversation and do not require an app install.
- **Restaurants and bars:** reservations, editable floor plan, table service, modifiers and allergens, kitchen/bar tickets, waiter shifts and cash, menu photos, payments, ingredient stock receipts and movements. Recipe depletion, waste, verified tax and fiscal daily close remain to be built.
- **Accommodation:** branch-scoped rooms and stays, capacity and date-overlap checks, room assignment, inquiry/confirmation/check-in/check-out, housekeeping progression, guest directory, suppliers, and sales drafts. Seasonal rate plans, OTA/channel synchronization, and production database setup remain to be built.
- **Retail and wholesale:** sales drafts, supplier purchase orders and partial receipts, product inventory and movements, customer/supplier records, and service follow-ups. Fiscal POS checkout and live payment processing remain to be built.
- **Field service:** customer-linked work orders and appointments, team assignment, priority, scheduling, and status history, with shared parts inventory and sales drafts.
- **Professional services:** client appointments, work/project follow-ups, team assignment, client directory, and sales drafts.
- **Business workspace:** the shared customer, supplier, sales, inventory, appointment, and work-order modules.

Dashboard cards and overview rows are labeled sample operations; they are illustrative preview data, not live reporting.

## Platform boundaries

Use a multi-tenant relational database with a required `organization_id` on every business record and branch-level scope where it applies. Enforce authorization in the API, use an append-only audit log for money and record-state changes, and model external services behind adapters. Greek invoicing, VAT, and myDATA rules should be checked against current official specifications before implementation.

Suggested first production slices:

1. Identity, organizations, branches, role permissions, database migrations, and audit events.
2. Transfers booking lifecycle and dispatch board, including vehicle/driver availability.
3. Restaurant table/order lifecycle, kitchen tickets, shift close, and ingredient stock.
4. Shared customer/supplier records, documents, payments, reporting, and exports.
5. Integrations, import tools, backups, observability, and migration from existing systems.
