import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";
import type { TenantSqlClient } from "@repo/erp-db";

export const dynamic = "force-dynamic";
const writeRoles = ["owner", "admin", "manager", "staff"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type LockedOrder = { id: string; order_number: string; status: string };

async function lockOrder(client: TenantSqlClient, branchId: string, orderId: string) {
  const result = await client.query(
    `SELECT id, order_number, status FROM erp.purchase_orders WHERE branch_id = $1 AND id = $2 FOR UPDATE`,
    [branchId, orderId],
  );
  const order = result.rows[0] as LockedOrder | undefined;
  if (!order) throw new ApiProblem(404, "Purchase order not found in this branch.");
  return order;
}

export async function PATCH(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!uuidPattern.test(orderId)) throw new ApiProblem(400, "The purchase order reference is invalid.");
    const body = await readJsonObject(request);
    if (body.action !== "order" && body.action !== "cancel" && body.action !== "receive") throw new ApiProblem(400, "Choose order, receive or cancel.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, writeRoles);
      const branchId = tenant.identity.branchId;
      if (!branchId) throw new ApiProblem(400, "Choose a branch before updating a purchase order.");
      const order = await lockOrder(client, branchId, orderId);
      if (body.action === "order") {
        if (order.status !== "draft") throw new ApiProblem(409, "Only a draft purchase order can be marked ordered.");
        await client.query(`UPDATE erp.purchase_orders SET status = 'ordered' WHERE branch_id = $1 AND id = $2`, [branchId, order.id]);
        await audit(client, tenant.identity.organizationId, branchId, tenant.identity.userId, order.id, "purchase_order_ordered", { status: order.status }, { status: "ordered" });
        return Response.json({ id: order.id, status: "ordered" });
      }
      if (body.action === "cancel") {
        if (!(["draft", "ordered", "partially_received"].includes(order.status))) throw new ApiProblem(409, "This purchase order can no longer be cancelled.");
        if (order.status !== "partially_received") {
          const received = await client.query(`SELECT 1 FROM erp.purchase_order_lines WHERE branch_id = $1 AND purchase_order_id = $2 AND quantity_received > 0 LIMIT 1`, [branchId, order.id]);
          if (received.rowCount) throw new ApiProblem(409, "An order with received stock cannot be cancelled.");
        }
        await client.query(`UPDATE erp.purchase_orders SET status = 'cancelled' WHERE branch_id = $1 AND id = $2`, [branchId, order.id]);
        await audit(client, tenant.identity.organizationId, branchId, tenant.identity.userId, order.id, "purchase_order_cancelled", { status: order.status }, { status: "cancelled" });
        return Response.json({ id: order.id, status: "cancelled" });
      }

      if (!["ordered", "partially_received"].includes(order.status)) throw new ApiProblem(409, "Only an ordered purchase order can receive stock.");
      if (typeof body.idempotencyKey !== "string" || !uuidPattern.test(body.idempotencyKey)) throw new ApiProblem(400, "A valid receipt reference is required.");
      if (!Array.isArray(body.lines) || body.lines.length === 0 || body.lines.length > 100) throw new ApiProblem(400, "Choose at least one line to receive.");
      const requested = body.lines.map((value) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiProblem(400, "A receipt line is invalid.");
        const line = value as Record<string, unknown>;
        if (typeof line.lineId !== "string" || !uuidPattern.test(line.lineId)) throw new ApiProblem(400, "A purchase line reference is invalid.");
        if (typeof line.quantity !== "number" || !Number.isFinite(line.quantity) || line.quantity < 0 || line.quantity > 10000000 || Math.round(line.quantity * 1000) !== line.quantity * 1000) throw new ApiProblem(400, "Received quantities must be non-negative with up to three decimals.");
        return { lineId: line.lineId, quantity: line.quantity };
      }).filter((line) => line.quantity > 0);
      if (!requested.length || new Set(requested.map((line) => line.lineId)).size !== requested.length) throw new ApiProblem(400, "Enter a positive received quantity on at least one unique line.");

      const receipt = await client.query<{ id: string }>(
        `INSERT INTO erp.purchase_order_receipts (organization_id, branch_id, purchase_order_id, idempotency_key, received_by)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (organization_id, branch_id, idempotency_key) DO NOTHING RETURNING id`,
        [tenant.identity.organizationId, branchId, order.id, body.idempotencyKey, tenant.identity.userId],
      );
      if (!receipt.rowCount) {
        const prior = await client.query<{ id: string; purchase_order_id: string }>(
          `SELECT id, purchase_order_id FROM erp.purchase_order_receipts WHERE branch_id = $1 AND idempotency_key = $2`,
          [branchId, body.idempotencyKey],
        );
        if (prior.rows[0]?.purchase_order_id !== order.id) throw new ApiProblem(409, "This receipt reference was already used for another order.");
        return Response.json({ id: order.id, status: order.status, replayed: true });
      }
      const receiptId = receipt.rows[0].id;
      const existingLines = await client.query(
        `SELECT id, catalog_item_id, item_name, unit_of_measure, quantity_ordered, quantity_received, unit_cost
           FROM erp.purchase_order_lines WHERE branch_id = $1 AND purchase_order_id = $2 ORDER BY id FOR UPDATE`,
        [branchId, order.id],
      );
      const lineById = new Map(existingLines.rows.map((row) => [String(row.id), row as { id: string; catalog_item_id: string; item_name: string; unit_of_measure: string; quantity_ordered: string; quantity_received: string; unit_cost: string }]));
      for (const line of requested) {
        const current = lineById.get(line.lineId);
        if (!current) throw new ApiProblem(400, "One of the selected lines does not belong to this purchase order.");
        const outstanding = Number(current.quantity_ordered) - Number(current.quantity_received);
        if (line.quantity > outstanding + 0.0000001) throw new ApiProblem(409, `Received quantity exceeds the remaining amount for ${current.item_name}.`);
        const updatedReceived = Number(current.quantity_received) + line.quantity;
        await client.query(
          `UPDATE erp.purchase_order_lines SET quantity_received = $4 WHERE branch_id = $1 AND purchase_order_id = $2 AND id = $3`,
          [branchId, order.id, current.id, updatedReceived.toFixed(3)],
        );
        await client.query(
          `INSERT INTO erp.stock_movements
             (organization_id, branch_id, catalog_item_id, movement_type, quantity_delta, unit_of_measure, unit_cost,
              source_type, source_id, note, recorded_by)
           VALUES ($1,$2,$3,'receipt',$4,$5,$6,'purchase_receipt',$7,$8,$9)`,
          [tenant.identity.organizationId, branchId, current.catalog_item_id, line.quantity.toFixed(3), current.unit_of_measure,
            Number(current.unit_cost).toFixed(4), receiptId, `Purchase order ${order.order_number}`, tenant.identity.userId],
        );
      }
      const afterLines = existingLines.rows.map((raw) => {
        const current = raw as { id: string; quantity_ordered: string; quantity_received: string };
        const receiptLine = requested.find((line) => line.lineId === current.id);
        return Number(current.quantity_received) + (receiptLine?.quantity ?? 0) >= Number(current.quantity_ordered) - 0.0000001;
      });
      const nextStatus = afterLines.every(Boolean) ? "received" : "partially_received";
      await client.query(`UPDATE erp.purchase_orders SET status = $3 WHERE branch_id = $1 AND id = $2`, [branchId, order.id, nextStatus]);
      await audit(client, tenant.identity.organizationId, branchId, tenant.identity.userId, order.id, "purchase_order_stock_received", { status: order.status }, { status: nextStatus, receipt_id: receiptId, line_count: requested.length });
      return Response.json({ id: order.id, receiptId, status: nextStatus, replayed: false });
    });
  } catch (error) {
    return apiError(error, "The purchase order could not be updated.");
  }
}

async function audit(client: TenantSqlClient, organizationId: string, branchId: string, userId: string, entityId: string, action: string, before: object, after: object) {
  await client.query(
    `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
     VALUES ($1,$2,$3,$4,'purchase_order',$5,$6::jsonb,$7::jsonb)`,
    [organizationId, branchId, userId, action, entityId, JSON.stringify(before), JSON.stringify(after)],
  );
}
