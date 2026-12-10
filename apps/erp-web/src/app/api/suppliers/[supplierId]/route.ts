import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ supplierId: string }> }) {
  try {
    const { supplierId } = await context.params;
    if (!uuidPattern.test(supplierId)) throw new ApiProblem(400, "The supplier reference is invalid.");
    const body = await readJsonObject(request);
    const fields: Array<[string, unknown]> = [];
    if (Object.hasOwn(body, "displayName")) fields.push(["display_name", requiredText(body.displayName, 160)]);
    if (Object.hasOwn(body, "taxIdentifier")) fields.push(["tax_identifier", optionalText(body.taxIdentifier, 32)]);
    if (Object.hasOwn(body, "email")) {
      const email = optionalText(body.email, 254);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiProblem(400, "Enter a valid email address.");
      fields.push(["email", email]);
    }
    if (Object.hasOwn(body, "phone")) fields.push(["phone", optionalText(body.phone, 48)]);
    if (Object.hasOwn(body, "notes")) fields.push(["notes", optionalText(body.notes, 2000)]);
    if (!fields.length) throw new ApiProblem(400, "There are no supplier details to update.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "finance"]);
      const assignments = fields.map(([column], index) => `${column} = $${index + 1}`).join(", ");
      const { rows } = await client.query(
        `UPDATE erp.suppliers SET ${assignments}, updated_at = now()
          WHERE organization_id = $${fields.length + 1} AND id = $${fields.length + 2}
            AND (branch_id IS NULL OR branch_id = $${fields.length + 3}) AND NOT is_archived
         RETURNING id, display_name, tax_identifier, email::text AS email, phone, notes, created_at, updated_at`,
        [...fields.map(([, value]) => value), tenant.identity.organizationId, supplierId, tenant.identity.branchId],
      );
      if (!rows[0]) throw new ApiProblem(404, "The supplier was not found.");
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id)
         VALUES ($1,$2,$3,'supplier_updated','supplier',$4)`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, supplierId],
      );
      return Response.json({ supplier: rows[0] });
    });
  } catch (error) {
    return apiError(error, "The supplier could not be updated.");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ supplierId: string }> }) {
  try {
    const { supplierId } = await context.params;
    if (!uuidPattern.test(supplierId)) throw new ApiProblem(400, "The supplier reference is invalid.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager"]);
      const result = await client.query(
        `UPDATE erp.suppliers SET is_archived = true, updated_at = now()
          WHERE organization_id = $1 AND id = $2 AND (branch_id IS NULL OR branch_id = $3) AND NOT is_archived`,
        [tenant.identity.organizationId, supplierId, tenant.identity.branchId],
      );
      if (!result.rowCount) throw new ApiProblem(404, "The supplier was not found.");
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id)
         VALUES ($1,$2,$3,'supplier_archived','supplier',$4)`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, supplierId],
      );
      return Response.json({ supplierId, archived: true });
    });
  } catch (error) {
    return apiError(error, "The supplier could not be archived.");
  }
}
