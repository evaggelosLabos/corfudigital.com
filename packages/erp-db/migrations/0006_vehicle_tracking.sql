BEGIN;

CREATE TABLE erp.driver_app_pairings (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  driver_id uuid NOT NULL,
  vehicle_id uuid NOT NULL,
  issued_by_user_id uuid NOT NULL REFERENCES erp.users(id) ON DELETE RESTRICT,
  pairing_code_hash char(64) NOT NULL,
  pairing_expires_at timestamptz NOT NULL,
  redeemed_at timestamptz,
  device_token_hash char(64) UNIQUE,
  token_expires_at timestamptz,
  revoked_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, branch_id, id),
  UNIQUE (pairing_code_hash),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, driver_id) REFERENCES erp.staff_profiles(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, vehicle_id) REFERENCES erp.vehicles(organization_id, branch_id, id) ON DELETE RESTRICT,
  CHECK ((redeemed_at IS NULL AND device_token_hash IS NULL AND token_expires_at IS NULL) OR
         (redeemed_at IS NOT NULL AND device_token_hash IS NOT NULL AND token_expires_at IS NOT NULL))
);
CREATE INDEX driver_app_pairings_branch_idx ON erp.driver_app_pairings(organization_id, branch_id, created_at DESC);

CREATE TABLE erp.vehicle_locations (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  vehicle_id uuid NOT NULL,
  driver_id uuid NOT NULL,
  pairing_id uuid NOT NULL,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy_m double precision CHECK (accuracy_m BETWEEN 0 AND 10000),
  speed_mps double precision CHECK (speed_mps BETWEEN 0 AND 150),
  heading_deg double precision CHECK (heading_deg BETWEEN 0 AND 360),
  recorded_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, branch_id, vehicle_id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, vehicle_id) REFERENCES erp.vehicles(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, driver_id) REFERENCES erp.staff_profiles(organization_id, branch_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, pairing_id) REFERENCES erp.driver_app_pairings(organization_id, branch_id, id) ON DELETE RESTRICT
);
ALTER TABLE erp.driver_app_pairings ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.driver_app_pairings FORCE ROW LEVEL SECURITY;
CREATE POLICY driver_app_pairings_tenant_scope ON erp.driver_app_pairings
  USING (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id())
  WITH CHECK (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id());
CREATE POLICY driver_app_pairings_code_scope ON erp.driver_app_pairings
  USING (pairing_code_hash = NULLIF(current_setting('app.driver_pairing_hash', true), ''))
  WITH CHECK (pairing_code_hash = NULLIF(current_setting('app.driver_pairing_hash', true), ''));
CREATE POLICY driver_app_pairings_device_scope ON erp.driver_app_pairings
  USING (device_token_hash = NULLIF(current_setting('app.driver_token_hash', true), ''))
  WITH CHECK (device_token_hash = NULLIF(current_setting('app.driver_token_hash', true), ''));

ALTER TABLE erp.vehicle_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.vehicle_locations FORCE ROW LEVEL SECURITY;
CREATE POLICY vehicle_locations_tenant_scope ON erp.vehicle_locations
  USING (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id())
  WITH CHECK (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id());

COMMIT;
