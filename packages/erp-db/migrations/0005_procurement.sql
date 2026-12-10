BEGIN;

CREATE TABLE erp.purchase_orders (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  order_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ordered','partially_received','received','cancelled')),
  order_date date NOT NULL DEFAULT current_date,
  expected_date date,
  currency char(3) NOT NULL DEFAULT 'EUR',
  net_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (net_total >= 0),
  notes text,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, supplier_id) REFERENCES erp.suppliers(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, id),
  UNIQUE (organization_id, branch_id, order_number),
  CHECK (expected_date IS NULL OR expected_date >= order_date)
);
CREATE INDEX purchase_orders_status_idx
  ON erp.purchase_orders(organization_id, branch_id, status, order_date DESC);

CREATE TABLE erp.purchase_order_lines (
  organization_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL,
  catalog_item_id uuid NOT NULL,
  item_name text NOT NULL,
  sku text,
  unit_of_measure text NOT NULL,
  quantity_ordered numeric(12,3) NOT NULL CHECK (quantity_ordered > 0),
  quantity_received numeric(12,3) NOT NULL DEFAULT 0 CHECK (quantity_received >= 0 AND quantity_received <= quantity_ordered),
  unit_cost numeric(12,4) NOT NULL CHECK (unit_cost >= 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id, purchase_order_id) REFERENCES erp.purchase_orders(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, catalog_item_id) REFERENCES erp.catalog_items(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, purchase_order_id, id),
  UNIQUE (organization_id, branch_id, purchase_order_id, catalog_item_id)
);
CREATE INDEX purchase_order_lines_order_idx
  ON erp.purchase_order_lines(organization_id, branch_id, purchase_order_id, created_at);

CREATE TABLE erp.purchase_order_receipts (
  organization_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  received_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id, purchase_order_id) REFERENCES erp.purchase_orders(organization_id, branch_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, idempotency_key)
);
CREATE INDEX purchase_order_receipts_order_idx
  ON erp.purchase_order_receipts(organization_id, branch_id, purchase_order_id, received_at DESC);

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['purchase_orders','purchase_order_lines','purchase_order_receipts'] LOOP
    EXECUTE format('ALTER TABLE erp.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE erp.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON erp.%I USING (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id()) WITH CHECK (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id())',
      table_name || '_tenant_scope', table_name
    );
  END LOOP;
END $$;

CREATE TRIGGER purchase_orders_updated_at
  BEFORE UPDATE ON erp.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION erp.set_updated_at();

COMMIT;
