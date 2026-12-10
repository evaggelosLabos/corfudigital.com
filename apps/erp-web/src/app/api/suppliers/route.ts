import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const readRoles = ["owner", "admin", "manager", "finance", "staff"] as const;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, readRoles);
      const { rows } = await client.query(
        `SELECT id, display_name, tax_identifier, email::text AS email, phone, notes, created_at, updated_at
           FROM erp.suppliers
          WHERE NOT is_archived AND (branch_id IS NULL OR branch_id = $1)
          ORDER BY display_name
          LIMIT 500`,
        [tenant.identity.branchId],
      );
      return Response.json({ suppliers: rows });
    });
  } catch (error) {
    return apiError(error, "Suppliers could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const displayName = requiredText(body.displayName, 160);
    const taxIdentifier = optionalText(body.taxIdentifier, 32);
    const email = optionalText(body.email, 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiProblem(400, "Enter a valid email address.");
    const phone = optionalText(body.phone, 48);
    const notes = optionalText(body.notes, 2000);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "finance"]);
      const id = randomUUID();
      const { rows } = await client.query(
        `INSERT INTO erp.suppliers (organization_id, id, branch_id, display_name, tax_identifier, email, phone, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, display_name, tax_identifier, email::text AS email, phone, notes, created_at, updated_at`,
        [tenant.identity.organizationId, id, tenant.identity.branchId, displayName, taxIdentifier, email, phone, notes],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'supplier_created','supplier',$4,jsonb_build_object('display_name',$5::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, id, displayName],
      );
      return Response.json({ supplier: rows[0] }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The supplier could not be saved.");
  }
}
