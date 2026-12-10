import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!uuidPattern.test(orderId)) throw new ApiProblem(400, "The order reference is invalid.");
    const body = await readJsonObject(request);
    if (body.status !== "bill_requested") throw new ApiProblem(400, "Only bill requests can be recorded from the waiter PDA.");

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "staff"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before changing a table order.");
      const order = await client.query<{ status: string }>(
        `SELECT status FROM erp.restaurant_orders
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3
          FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      const current = order.rows[0];
      if (!current) throw new ApiProblem(404, "The table order was not found.");
      if (current.status !== "sent_to_kitchen") throw new ApiProblem(409, "Send all order items before requesting the bill.");
      const unsent = await client.query<{ pending: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM erp.restaurant_order_lines
            WHERE organization_id = $1 AND branch_id = $2 AND order_id = $3 AND quantity > sent_quantity
         ) AS pending`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      if (unsent.rows[0]?.pending) throw new ApiProblem(409, "Send all order items before requesting the bill.");

      await client.query(
        `UPDATE erp.restaurant_orders SET status = 'bill_requested'
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id)
         VALUES ($1,$2,$3,'bill_requested','restaurant_order',$4)`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, orderId],
      );
      return Response.json({ orderId, status: "bill_requested" });
    });
  } catch (error) {
    return apiError(error, "The bill request could not be recorded.");
  }
}
