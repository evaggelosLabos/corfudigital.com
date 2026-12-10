BEGIN;

CREATE TABLE erp.accommodation_units (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  unit_code text NOT NULL CHECK (length(trim(unit_code)) BETWEEN 1 AND 32),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  unit_type text NOT NULL CHECK (unit_type IN ('room','suite','apartment','villa','bed')),
  capacity_adults smallint NOT NULL CHECK (capacity_adults > 0),
  capacity_children smallint NOT NULL DEFAULT 0 CHECK (capacity_children >= 0),
  floor_label text,
  nightly_rate numeric(12,2) NOT NULL DEFAULT 0 CHECK (nightly_rate >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  operational_status text NOT NULL DEFAULT 'active' CHECK (operational_status IN ('active','maintenance','blocked')),
  housekeeping_status text NOT NULL DEFAULT 'ready' CHECK (housekeeping_status IN ('ready','dirty','cleaning','inspected')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, id),
  UNIQUE (organization_id, branch_id, unit_code)
);
CREATE INDEX accommodation_units_status_idx
  ON erp.accommodation_units(organization_id, branch_id, operational_status, housekeeping_status, unit_code);

CREATE TABLE erp.accommodation_stays (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  stay_number text NOT NULL,
  unit_id uuid,
  customer_id uuid,
  guest_name text NOT NULL CHECK (length(trim(guest_name)) BETWEEN 1 AND 200),
  guest_phone text,
  guest_email citext,
  check_in_date date NOT NULL,
  check_out_date date NOT NULL,
  adults smallint NOT NULL DEFAULT 1 CHECK (adults > 0),
  children smallint NOT NULL DEFAULT 0 CHECK (children >= 0),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('inquiry','confirmed','checked_in','checked_out','cancelled','no_show')),
  booking_source text NOT NULL DEFAULT 'direct' CHECK (booking_source IN ('direct','phone','ota','walk_in','other')),
  nightly_rate numeric(12,2) NOT NULL DEFAULT 0 CHECK (nightly_rate >= 0),
  total_amount numeric(12,2) CHECK (total_amount >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR',
  notes text,
  created_by uuid REFERENCES erp.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, unit_id) REFERENCES erp.accommodation_units(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, customer_id) REFERENCES erp.customers(organization_id, id) ON DELETE RESTRICT,
  UNIQUE (organization_id, branch_id, stay_number),
  CHECK (check_out_date > check_in_date)
);
CREATE INDEX accommodation_stays_calendar_idx
  ON erp.accommodation_stays(organization_id, branch_id, check_in_date, check_out_date, status);
CREATE INDEX accommodation_stays_unit_idx
  ON erp.accommodation_stays(organization_id, branch_id, unit_id, check_in_date, check_out_date)
  WHERE unit_id IS NOT NULL AND status IN ('confirmed','checked_in');

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['accommodation_units','accommodation_stays'] LOOP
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
