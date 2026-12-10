BEGIN;

ALTER TABLE erp.sales_documents
  ADD COLUMN source_system text NOT NULL DEFAULT 'corfu_erp'
    CHECK (source_system IN ('corfu_erp','aade_mydata')),
  ADD COLUMN source_uid text,
  ADD COLUMN source_qr_url text,
  ADD COLUMN counterparty_name text,
  ADD COLUMN counterparty_vat text,
  ADD COLUMN counterparty_address text;

CREATE UNIQUE INDEX sales_documents_aade_mark_unique
  ON erp.sales_documents (organization_id, branch_id, external_tax_reference)
  WHERE source_system = 'aade_mydata' AND external_tax_reference IS NOT NULL;

CREATE TABLE erp.sales_document_lines (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  sales_document_id uuid NOT NULL,
  line_number integer NOT NULL CHECK (line_number > 0),
  description text NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 1000),
  quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit_of_measure text,
  unit_net_price numeric(12,2) CHECK (unit_net_price >= 0),
  net_value numeric(12,2) NOT NULL CHECK (net_value >= 0),
  vat_rate numeric(5,2) CHECK (vat_rate >= 0 AND vat_rate <= 100),
  vat_amount numeric(12,2) CHECK (vat_amount >= 0),
  vat_exemption_code text,
  gross_value numeric(12,2) NOT NULL CHECK (gross_value >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, sales_document_id) REFERENCES erp.sales_documents(organization_id, branch_id, id) ON DELETE CASCADE,
  UNIQUE (organization_id, branch_id, sales_document_id, line_number)
);
CREATE INDEX sales_document_lines_document_idx
  ON erp.sales_document_lines (organization_id, branch_id, sales_document_id, line_number);

ALTER TABLE erp.sales_document_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.sales_document_lines FORCE ROW LEVEL SECURITY;
CREATE POLICY sales_document_lines_tenant_scope ON erp.sales_document_lines
  USING (organization_id = erp.current_organization_id()
    AND (branch_id IS NULL OR erp.current_branch_id() IS NULL OR branch_id = erp.current_branch_id()))
  WITH CHECK (organization_id = erp.current_organization_id()
    AND (branch_id IS NULL OR erp.current_branch_id() IS NULL OR branch_id = erp.current_branch_id()));

COMMIT;
