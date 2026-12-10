import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";
import { centsAsDecimal, moneyCents, requireOrderRole } from "@/lib/restaurant-order-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!uuidPattern.test(orderId)) throw new ApiProblem(400, "The order reference is invalid.");
    const body = await readJsonObject(request);
    if (body.method !== "cash" && body.method !== "card_terminal") throw new ApiProblem(400, "Choose cash or card terminal.");
    const amount = body.amount;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) throw new ApiProblem(400, "Enter the full amount received.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "staff"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before recording an order payment.");
      const orderResult = await client.query<{ status: string; total: string; shift_id: string | null }>(
        `SELECT status, total::text AS total, shift_id FROM erp.restaurant_orders
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3 FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      const order = orderResult.rows[0];
      if (!order) throw new ApiProblem(404, "The table order was not found.");
      if (order.status !== "bill_requested") throw new ApiProblem(409, "Request the bill before recording payment.");
      if (moneyCents(order.total) !== Math.round(amount * 100)) throw new ApiProblem(409, "The payment amount must match the full order total.");
      if (!order.shift_id) throw new ApiProblem(409, "This order has no waiter shift for payment reconciliation.");
      const shiftResult = await client.query<{ id: string }>(
        `SELECT id FROM erp.business_shifts WHERE organization_id = $1 AND branch_id = $2 AND id = $3 AND status = 'open' FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, order.shift_id],
      );
      if (!shiftResult.rowCount) throw new ApiProblem(409, "The waiter shift is closed; a manager must review this order.");
      const paymentId = randomUUID();
      await client.query(
        `INSERT INTO erp.payments (organization_id, id, branch_id, restaurant_order_id, amount, method, status, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,'recorded',$7)`,
        [tenant.identity.organizationId, paymentId, tenant.identity.branchId, orderId, centsAsDecimal(Math.round(amount * 100)), body.method, tenant.identity.userId],
      );
      if (body.method === "cash") {
        await client.query(
          `INSERT INTO erp.cash_movements (organization_id, branch_id, shift_id, payment_id, movement_type, direction, amount, recorded_by, note)
           VALUES ($1,$2,$3,$4,'cash_sale','in',$5,$6,'Restaurant order payment')`,
          [tenant.identity.organizationId, tenant.identity.branchId, order.shift_id, paymentId, centsAsDecimal(Math.round(amount * 100)), tenant.identity.userId],
        );
      }
      await client.query(
        `UPDATE erp.restaurant_orders SET status = 'paid', closed_at = now()
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'payment_recorded','restaurant_order',$4,jsonb_build_object('payment_id',$5::text,'method',$6::text,'amount',$7::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, orderId, paymentId, body.method, amount],
      );
      return Response.json({ paymentId, orderId, status: "paid", amount, method: body.method }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The order payment could not be recorded.");
  }
}
