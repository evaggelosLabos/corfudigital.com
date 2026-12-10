import { randomBytes, randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const customerRoles = ["owner", "admin", "manager", "finance", "dispatcher", "waiter", "cashier", "staff"] as const;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, customerRoles);
      const { rows } = await client.query(
        `SELECT id, customer_number, display_name, tax_identifier, billing_address, email::text AS email, phone,
                preferred_language, notes, created_at, updated_at
           FROM erp.customers
          WHERE NOT is_archived AND (branch_id IS NULL OR branch_id = $1)
          ORDER BY display_name
          LIMIT 500`,
        [tenant.identity.branchId],
      );
      return Response.json({ customers: rows });
    });
  } catch (error) {
    return apiError(error, "Customers could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const displayName = requiredText(body.displayName, 160);
    const email = optionalText(body.email, 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiProblem(400, "Enter a valid email address.");
    const phone = optionalText(body.phone, 48);
    const taxIdentifier = optionalText(body.taxIdentifier, 32);
    const billingAddress = optionalText(body.billingAddress, 300);
    const notes = optionalText(body.notes, 2000);
    const preferredLanguage = optionalText(body.preferredLanguage, 12) ?? "el";
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, customerRoles);
      const id = randomUUID();
      const customerNumber = `CD-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(2).toString("hex").toUpperCase()}`;
      const { rows } = await client.query(
        `INSERT INTO erp.customers
           (organization_id, id, branch_id, customer_number, display_name, tax_identifier, billing_address,
            email, phone, preferred_language, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING id, customer_number, display_name, tax_identifier, billing_address, email::text AS email,
                   phone, preferred_language, notes, created_at, updated_at`,
        [tenant.identity.organizationId, id, tenant.identity.branchId, customerNumber, displayName, taxIdentifier, billingAddress, email, phone, preferredLanguage, notes],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'customer_created','customer',$4,jsonb_build_object('customer_number',$5::text,'display_name',$6::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, id, customerNumber, displayName],
      );
      return Response.json({ customer: rows[0] }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The customer could not be saved.");
  }
}
