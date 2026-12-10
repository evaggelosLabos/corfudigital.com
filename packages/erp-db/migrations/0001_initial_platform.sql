BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE SCHEMA IF NOT EXISTS erp;

CREATE OR REPLACE FUNCTION erp.current_organization_id()
RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION erp.current_branch_id()
RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.branch_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION erp.current_user_id()
RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION erp.current_role()
RETURNS text LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT NULLIF(current_setting('app.role', true), '')
$$;

CREATE TABLE erp.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$'),
  primary_sector text NOT NULL CHECK (primary_sector IN ('transfers','hospitality','accommodation','retail','field_service','professional_services')),
  enabled_sectors text[] NOT NULL DEFAULT '{}',
  default_currency char(3) NOT NULL DEFAULT 'EUR',
  time_zone text NOT NULL DEFAULT 'Europe/Athens',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE erp.branches (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL CHECK (length(trim(code)) BETWEEN 1 AND 32),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  address text,
  time_zone text NOT NULL DEFAULT 'Europe/Athens',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, code)
);

CREATE TABLE erp.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject text NOT NULL UNIQUE,
  email citext NOT NULL UNIQUE,
  display_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE erp.organization_memberships (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES erp.users(id) ON DELETE RESTRICT,
  branch_id uuid,
  role text NOT NULL CHECK (role IN ('owner','admin','manager','finance','dispatcher','waiter','cashier','cook','bar_staff','staff')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended','removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX organization_memberships_scope_unique
  ON erp.organization_memberships (organization_id, user_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX organization_memberships_user_idx ON erp.organization_memberships(user_id, organization_id, status);

CREATE TABLE erp.customers (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid,
  customer_number text,
  display_name text NOT NULL,
  tax_identifier text,
  billing_address text,
  email citext,
  phone text,
  preferred_language text NOT NULL DEFAULT 'en',
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, customer_number)
);
CREATE INDEX customers_name_idx ON erp.customers(organization_id, lower(display_name));
CREATE INDEX customers_phone_idx ON erp.customers(organization_id, phone) WHERE phone IS NOT NULL;

CREATE TABLE erp.suppliers (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid,
  display_name text NOT NULL,
  tax_identifier text,
  email citext,
  phone text,
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE erp.catalog_items (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid,
  sku text,
  name text NOT NULL,
  item_type text NOT NULL CHECK (item_type IN ('service','product','menu_item','ingredient','fee')),
  category text,
  unit_of_measure text NOT NULL DEFAULT 'each',
  unit_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  kitchen_station text CHECK (kitchen_station IN ('kitchen','bar')),
  is_stock_tracked boolean NOT NULL DEFAULT false,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, sku)
);
CREATE INDEX catalog_items_type_idx ON erp.catalog_items(organization_id, item_type, is_available);

CREATE TABLE erp.restaurant_menu_images (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  branch_id uuid,
  catalog_item_id uuid NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/webp')),
  image_data bytea NOT NULL CHECK (octet_length(image_data) BETWEEN 1 AND 5242880),
  uploaded_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, catalog_item_id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, catalog_item_id) REFERENCES erp.catalog_items(organization_id, id) ON DELETE CASCADE
);

CREATE TABLE erp.staff_profiles (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  user_id uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  job_category text NOT NULL CHECK (job_category IN ('driver','waiter','cook','bar_staff','manager','technician','other')),
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, id)
);

CREATE TABLE erp.vehicles (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  registration text NOT NULL,
  make text,
  model text,
  passenger_capacity smallint NOT NULL CHECK (passenger_capacity > 0),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','in_service','maintenance','inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, registration),
  UNIQUE (organization_id, branch_id, id)
);

CREATE TABLE erp.transfer_bookings (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  reference text NOT NULL,
  customer_id uuid,
  service_at timestamptz NOT NULL,
  guest_name text NOT NULL,
  guest_phone text,
  pickup text NOT NULL,
  destination text NOT NULL,
  passenger_count smallint NOT NULL CHECK (passenger_count > 0),
  arrival_reference text,
  driver_id uuid,
  vehicle_id uuid,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','needs_driver','driver_assigned','on_the_way','completed','cancelled')),
  quoted_total numeric(12,2) CHECK (quoted_total >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  notes text,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, driver_id) REFERENCES erp.staff_profiles(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, vehicle_id) REFERENCES erp.vehicles(organization_id, branch_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, reference)
);
CREATE INDEX transfer_bookings_dispatch_idx ON erp.transfer_bookings(organization_id, branch_id, service_at, status);

CREATE TABLE erp.restaurant_tables (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  table_code text NOT NULL,
  section text NOT NULL DEFAULT 'Main floor',
  capacity smallint NOT NULL CHECK (capacity > 0),
  layout_order integer NOT NULL DEFAULT 0 CHECK (layout_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, table_code),
  UNIQUE (organization_id, branch_id, id)
);

CREATE TABLE erp.pos_registers (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  register_code text NOT NULL,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, register_code)
);

CREATE TABLE erp.business_shifts (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  register_id uuid NOT NULL,
  waiter_id uuid,
  opened_by uuid NOT NULL REFERENCES erp.users(id) ON DELETE RESTRICT,
  closed_by uuid REFERENCES erp.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','reconciled','voided')),
  opening_float numeric(12,2) NOT NULL DEFAULT 0 CHECK (opening_float >= 0),
  expected_cash numeric(12,2) CHECK (expected_cash >= 0),
  counted_cash numeric(12,2) CHECK (counted_cash >= 0),
  cash_variance numeric(12,2),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  reconciled_at timestamptz,
  closing_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, register_id) REFERENCES erp.pos_registers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, waiter_id) REFERENCES erp.staff_profiles(organization_id, branch_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, register_id, id),
  UNIQUE (organization_id, branch_id, id),
  CHECK ((status = 'open' AND closed_at IS NULL) OR status <> 'open'),
  CHECK (status NOT IN ('closed','reconciled') OR closed_at IS NOT NULL)
);
CREATE UNIQUE INDEX business_shifts_one_open_register_without_waiter
  ON erp.business_shifts(organization_id, register_id) WHERE status = 'open' AND waiter_id IS NULL;
CREATE UNIQUE INDEX business_shifts_one_open_per_waiter
  ON erp.business_shifts(organization_id, waiter_id) WHERE status = 'open' AND waiter_id IS NOT NULL;
CREATE INDEX business_shifts_branch_idx ON erp.business_shifts(organization_id, branch_id, opened_at DESC);

CREATE TABLE erp.restaurant_reservations (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  customer_id uuid,
  table_id uuid,
  guest_name text NOT NULL,
  guest_phone text,
  guest_count smallint NOT NULL CHECK (guest_count > 0),
  starts_at timestamptz NOT NULL,
  duration_minutes smallint NOT NULL DEFAULT 120 CHECK (duration_minutes BETWEEN 15 AND 720),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('requested','confirmed','arrived','seated','completed','cancelled','no_show')),
  occasion text,
  dietary_notes text,
  general_notes text,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, table_id) REFERENCES erp.restaurant_tables(organization_id, branch_id, id) ON DELETE RESTRICT
);
CREATE INDEX restaurant_reservations_schedule_idx ON erp.restaurant_reservations(organization_id, branch_id, starts_at, status);

CREATE TABLE erp.restaurant_orders (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  order_number text NOT NULL,
  table_id uuid NOT NULL,
  shift_id uuid,
  customer_id uuid,
  waiter_id uuid,
  guest_count smallint NOT NULL DEFAULT 1 CHECK (guest_count > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent_to_kitchen','in_progress','bill_requested','paid','voided')),
  kitchen_note text,
  subtotal numeric(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_total numeric(12,2) CHECK (tax_total >= 0),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, table_id) REFERENCES erp.restaurant_tables(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, shift_id) REFERENCES erp.business_shifts(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, waiter_id) REFERENCES erp.staff_profiles(organization_id, branch_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, order_number),
  UNIQUE (organization_id, branch_id, id)
);
CREATE INDEX restaurant_orders_active_idx ON erp.restaurant_orders(organization_id, branch_id, status, opened_at DESC);

CREATE TABLE erp.restaurant_order_lines (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  order_id uuid NOT NULL,
  catalog_item_id uuid,
  item_name text NOT NULL,
  kitchen_station text NOT NULL CHECK (kitchen_station IN ('kitchen','bar')),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  quantity numeric(9,3) NOT NULL CHECK (quantity > 0),
  sent_quantity numeric(9,3) NOT NULL DEFAULT 0 CHECK (sent_quantity >= 0 AND sent_quantity <= quantity),
  line_note text,
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, order_id) REFERENCES erp.restaurant_orders(organization_id, branch_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, catalog_item_id) REFERENCES erp.catalog_items(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, id)
);
CREATE INDEX restaurant_order_lines_order_idx ON erp.restaurant_order_lines(organization_id, order_id);

CREATE TABLE erp.kitchen_tickets (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  order_id uuid NOT NULL,
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  station text NOT NULL CHECK (station IN ('kitchen','bar')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','in_progress','ready','served','voided')),
  note text,
  sent_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, order_id) REFERENCES erp.restaurant_orders(organization_id, branch_id, id) ON DELETE CASCADE,
  UNIQUE (organization_id, order_id, sequence_number, station),
  UNIQUE (organization_id, branch_id, id)
);
CREATE INDEX kitchen_tickets_queue_idx ON erp.kitchen_tickets(organization_id, branch_id, station, status, sent_at);

CREATE TABLE erp.kitchen_ticket_lines (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  ticket_id uuid NOT NULL,
  order_line_id uuid NOT NULL,
  quantity numeric(9,3) NOT NULL CHECK (quantity > 0),
  line_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, ticket_id) REFERENCES erp.kitchen_tickets(organization_id, branch_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, branch_id, order_line_id) REFERENCES erp.restaurant_order_lines(organization_id, branch_id, id) ON DELETE RESTRICT
);
CREATE INDEX kitchen_ticket_lines_ticket_idx ON erp.kitchen_ticket_lines(organization_id, ticket_id);

CREATE TABLE erp.stock_movements (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  catalog_item_id uuid NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('receipt','sale','waste','transfer_in','transfer_out','adjustment','return')),
  quantity_delta numeric(12,3) NOT NULL CHECK (quantity_delta <> 0),
  unit_of_measure text NOT NULL,
  unit_cost numeric(12,4) CHECK (unit_cost >= 0),
  source_type text,
  source_id uuid,
  note text,
  recorded_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, catalog_item_id) REFERENCES erp.catalog_items(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX stock_movements_item_idx ON erp.stock_movements(organization_id, branch_id, catalog_item_id, occurred_at DESC);

CREATE TABLE erp.sales_documents (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  customer_id uuid,
  document_type text NOT NULL CHECK (document_type IN ('quote','invoice','credit_note','receipt')),
  document_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','partially_paid','paid','voided')),
  issue_date date NOT NULL DEFAULT current_date,
  due_date date,
  currency char(3) NOT NULL DEFAULT 'EUR',
  net_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (net_total >= 0),
  tax_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  gross_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (gross_total >= 0),
  external_tax_reference text,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, document_type, document_number),
  UNIQUE (organization_id, branch_id, id)
);
CREATE INDEX sales_documents_due_idx ON erp.sales_documents(organization_id, branch_id, due_date, status);

CREATE TABLE erp.payments (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  sales_document_id uuid,
  restaurant_order_id uuid,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  method text NOT NULL CHECK (method IN ('cash','card_terminal','bank_transfer','online','other')),
  status text NOT NULL DEFAULT 'recorded' CHECK (status IN ('pending','recorded','reversed','failed')),
  external_reference text,
  recorded_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, sales_document_id) REFERENCES erp.sales_documents(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, restaurant_order_id) REFERENCES erp.restaurant_orders(organization_id, branch_id, id) ON DELETE RESTRICT,
  CHECK (num_nonnulls(sales_document_id, restaurant_order_id) = 1),
  UNIQUE (organization_id, branch_id, id)
);
CREATE INDEX payments_received_idx ON erp.payments(organization_id, branch_id, received_at DESC);

CREATE TABLE erp.cash_movements (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  shift_id uuid NOT NULL,
  payment_id uuid,
  movement_type text NOT NULL CHECK (movement_type IN ('opening_float','cash_sale','cash_refund','cash_in','cash_out','cash_drop','adjustment')),
  direction text NOT NULL CHECK (direction IN ('in','out')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  note text,
  recorded_by uuid REFERENCES erp.users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, shift_id) REFERENCES erp.business_shifts(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, payment_id) REFERENCES erp.payments(organization_id, branch_id, id) ON DELETE RESTRICT
);
CREATE INDEX cash_movements_shift_idx ON erp.cash_movements(organization_id, branch_id, shift_id, occurred_at);

CREATE TABLE erp.audit_events (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid,
  actor_user_id uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  request_id text,
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX audit_events_entity_idx ON erp.audit_events(organization_id, entity_type, entity_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION erp.reject_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit events are append-only';
END
$$;
CREATE TRIGGER audit_events_append_only
  BEFORE UPDATE OR DELETE ON erp.audit_events
  FOR EACH ROW EXECUTE FUNCTION erp.reject_audit_mutation();
CREATE TRIGGER stock_movements_append_only
  BEFORE UPDATE OR DELETE ON erp.stock_movements
  FOR EACH ROW EXECUTE FUNCTION erp.reject_audit_mutation();
CREATE TRIGGER payments_append_only
  BEFORE UPDATE OR DELETE ON erp.payments
  FOR EACH ROW EXECUTE FUNCTION erp.reject_audit_mutation();
CREATE TRIGGER kitchen_ticket_lines_append_only
  BEFORE UPDATE OR DELETE ON erp.kitchen_ticket_lines
  FOR EACH ROW EXECUTE FUNCTION erp.reject_audit_mutation();
CREATE TRIGGER cash_movements_append_only
  BEFORE UPDATE OR DELETE ON erp.cash_movements
  FOR EACH ROW EXECUTE FUNCTION erp.reject_audit_mutation();

CREATE OR REPLACE FUNCTION erp.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'organizations','branches','organization_memberships','customers','suppliers','catalog_items',
    'staff_profiles','vehicles','transfer_bookings','restaurant_tables','restaurant_reservations',
    'pos_registers','business_shifts','restaurant_orders','restaurant_order_lines','kitchen_tickets','sales_documents'
  ] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.set_updated_at()', table_name || '_updated_at', table_name);
  END LOOP;
END $$;

ALTER TABLE erp.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.organizations FORCE ROW LEVEL SECURITY;
CREATE POLICY organizations_tenant_scope ON erp.organizations
  USING (id = erp.current_organization_id())
  WITH CHECK (id = erp.current_organization_id());

ALTER TABLE erp.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.users FORCE ROW LEVEL SECURITY;
CREATE POLICY users_membership_scope ON erp.users
  USING (
    id = erp.current_user_id()
    OR EXISTS (
      SELECT 1 FROM erp.organization_memberships m
       WHERE m.user_id = erp.users.id
         AND m.organization_id = erp.current_organization_id()
         AND erp.current_role() IN ('owner','admin')
    )
  )
  WITH CHECK (id = erp.current_user_id());

ALTER TABLE erp.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.organization_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY memberships_tenant_scope ON erp.organization_memberships
  USING (
    organization_id = erp.current_organization_id()
    AND (user_id = erp.current_user_id() OR erp.current_role() IN ('owner','admin'))
  )
  WITH CHECK (
    organization_id = erp.current_organization_id()
    AND erp.current_role() IN ('owner','admin')
  );

ALTER TABLE erp.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.branches FORCE ROW LEVEL SECURITY;
CREATE POLICY branches_tenant_scope ON erp.branches
  USING (organization_id = erp.current_organization_id() AND (erp.current_branch_id() IS NULL OR id = erp.current_branch_id()))
  WITH CHECK (organization_id = erp.current_organization_id() AND (erp.current_branch_id() IS NULL OR id = erp.current_branch_id()));

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'customers','suppliers','catalog_items','staff_profiles','vehicles','transfer_bookings',
    'restaurant_tables','restaurant_reservations','restaurant_menu_images','pos_registers','business_shifts','restaurant_orders','restaurant_order_lines',
    'kitchen_tickets','kitchen_ticket_lines','stock_movements','sales_documents','payments','cash_movements','audit_events'
  ] LOOP
    EXECUTE format('ALTER TABLE erp.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE erp.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON erp.%I USING (organization_id = erp.current_organization_id() AND (branch_id IS NULL OR erp.current_branch_id() IS NULL OR branch_id = erp.current_branch_id())) WITH CHECK (organization_id = erp.current_organization_id() AND (branch_id IS NULL OR erp.current_branch_id() IS NULL OR branch_id = erp.current_branch_id()))',
      table_name || '_tenant_scope', table_name
    );
  END LOOP;
END $$;

COMMIT;
