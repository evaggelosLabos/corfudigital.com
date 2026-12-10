BEGIN;

CREATE TABLE erp.work_orders (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  work_order_number text NOT NULL,
  sector text NOT NULL DEFAULT 'business' CHECK (sector IN ('business','accommodation','retail','field_service','professional_services')),
  customer_id uuid,
  customer_name text NOT NULL CHECK (length(trim(customer_name)) BETWEEN 1 AND 200),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  description text,
  service_location text,
  assigned_to text,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','scheduled','in_progress','completed','cancelled')),
  scheduled_at timestamptz,
  due_at timestamptz,
  quoted_total numeric(12,2) CHECK (quoted_total >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, work_order_number)
);
CREATE INDEX work_orders_schedule_idx ON erp.work_orders(organization_id, branch_id, status, scheduled_at);
CREATE INDEX work_orders_customer_idx ON erp.work_orders(organization_id, customer_id, created_at DESC);

CREATE TABLE erp.appointments (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  appointment_number text NOT NULL,
  sector text NOT NULL DEFAULT 'business' CHECK (sector IN ('business','accommodation','retail','field_service','professional_services')),
  customer_id uuid,
  customer_name text NOT NULL CHECK (length(trim(customer_name)) BETWEEN 1 AND 200),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  location text,
  assigned_to text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','confirmed','checked_in','completed','cancelled','no_show')),
  notes text,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, appointment_number),
  CHECK (ends_at > starts_at)
);
CREATE INDEX appointments_schedule_idx ON erp.appointments(organization_id, branch_id, status, starts_at);
CREATE INDEX appointments_customer_idx ON erp.appointments(organization_id, customer_id, starts_at DESC);

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['work_orders','appointments'] LOOP
    EXECUTE format('ALTER TABLE erp.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE erp.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON erp.%I USING (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id()) WITH CHECK (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id())',
      table_name || '_tenant_scope', table_name
    );
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON erp.%I FOR EACH ROW EXECUTE FUNCTION erp.set_updated_at()', table_name || '_updated_at', table_name);
  END LOOP;
END $$;

COMMIT;
