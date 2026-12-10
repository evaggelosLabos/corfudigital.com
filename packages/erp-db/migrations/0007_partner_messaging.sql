BEGIN;

CREATE TABLE erp.partner_contacts (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  partner_type text NOT NULL CHECK (partner_type IN ('hotel_reception','travel_agency','business_contact','other')),
  contact_name text NOT NULL CHECK (length(trim(contact_name)) BETWEEN 2 AND 120),
  organization_name text NOT NULL CHECK (length(trim(organization_name)) BETWEEN 2 AND 160),
  email citext,
  phone text,
  portal_token_hash char(64) NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_by_user_id uuid NOT NULL REFERENCES erp.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, branch_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX partner_contacts_branch_activity_idx ON erp.partner_contacts(organization_id, branch_id, last_message_at DESC NULLS LAST);

CREATE TABLE erp.partner_messages (
  organization_id uuid NOT NULL REFERENCES erp.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  contact_id uuid NOT NULL,
  sender text NOT NULL CHECK (sender IN ('owner','partner','assistant')),
  sender_label text NOT NULL CHECK (length(trim(sender_label)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, branch_id) REFERENCES erp.branches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id, contact_id) REFERENCES erp.partner_contacts(organization_id, branch_id, id) ON DELETE CASCADE
);
CREATE INDEX partner_messages_thread_idx ON erp.partner_messages(organization_id, branch_id, contact_id, created_at DESC);

ALTER TABLE erp.partner_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.partner_contacts FORCE ROW LEVEL SECURITY;
CREATE POLICY partner_contacts_tenant_scope ON erp.partner_contacts
  USING (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id()
         AND erp.current_role() IN ('owner','admin','manager','dispatcher'))
  WITH CHECK (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id()
              AND erp.current_role() IN ('owner','admin','manager','dispatcher'));
CREATE POLICY partner_contacts_portal_scope ON erp.partner_contacts
  FOR SELECT USING (portal_token_hash = NULLIF(current_setting('app.partner_chat_token_hash', true), '') AND is_active);
CREATE POLICY partner_contacts_portal_touch ON erp.partner_contacts
  FOR UPDATE USING (portal_token_hash = NULLIF(current_setting('app.partner_chat_token_hash', true), '') AND is_active)
  WITH CHECK (portal_token_hash = NULLIF(current_setting('app.partner_chat_token_hash', true), '') AND is_active);

ALTER TABLE erp.partner_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp.partner_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY partner_messages_tenant_scope ON erp.partner_messages
  USING (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id()
         AND erp.current_role() IN ('owner','admin','manager','dispatcher'))
  WITH CHECK (organization_id = erp.current_organization_id() AND branch_id = erp.current_branch_id()
              AND erp.current_role() IN ('owner','admin','manager','dispatcher'));
CREATE POLICY partner_messages_portal_read ON erp.partner_messages
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM erp.partner_contacts c
     WHERE c.organization_id = partner_messages.organization_id
       AND c.branch_id = partner_messages.branch_id AND c.id = partner_messages.contact_id
       AND c.portal_token_hash = NULLIF(current_setting('app.partner_chat_token_hash', true), '') AND c.is_active
  ));
CREATE POLICY partner_messages_portal_send ON erp.partner_messages
  FOR INSERT WITH CHECK (sender = 'partner' AND EXISTS (
    SELECT 1 FROM erp.partner_contacts c
     WHERE c.organization_id = partner_messages.organization_id
       AND c.branch_id = partner_messages.branch_id AND c.id = partner_messages.contact_id
       AND c.portal_token_hash = NULLIF(current_setting('app.partner_chat_token_hash', true), '') AND c.is_active
  ));

COMMIT;
