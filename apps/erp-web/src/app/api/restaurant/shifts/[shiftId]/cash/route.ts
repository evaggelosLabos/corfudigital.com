import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1000000 && Math.round(value * 100) === value * 100;

export async function POST(request: Request, context: { params: Promise<{ shiftId: string }> }) {
  try {
    const { shiftId } = await context.params;
    if (!uuidPattern.test(shiftId)) throw new ApiProblem(400, "The shift reference is invalid.");
    const body = await readJsonObject(request);
    if (body.movementType !== "cash_in" && body.movementType !== "cash_out" && body.movementType !== "cash_drop") throw new ApiProblem(400, "Choose cash in, cash out, or cash drop.");
    const amount = body.amount;
    if (typeof amount !== "number" || !money(amount)) throw new ApiProblem(400, "Enter a valid cash amount.");
    const note = optionalText(body.note, 500);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "cashier", "waiter"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before recording cash.");
      const shift = await client.query<{ status: string; opened_by: string; waiter_id: string | null }>(
        `SELECT status, opened_by, waiter_id FROM erp.business_shifts
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3 FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, shiftId],
      );
      const current = shift.rows[0];
      if (!current) throw new ApiProblem(404, "The waiter shift was not found.");
      if (current.status !== "open") throw new ApiProblem(409, "Cash can be recorded only on an open shift.");
      if (tenant.role === "waiter" && current.opened_by !== tenant.identity.userId && current.waiter_id) {
        const owner = await client.query<{ user_id: string | null }>(
          `SELECT user_id FROM erp.staff_profiles WHERE organization_id = $1 AND id = $2`,
          [tenant.identity.organizationId, current.waiter_id],
        );
        if (owner.rows[0]?.user_id !== tenant.identity.userId) throw new ApiProblem(403, "Waiters can record cash only on their own shift.");
      }
      const movementId = randomUUID();
      const direction = body.movementType === "cash_in" ? "in" : "out";
      await client.query(
        `INSERT INTO erp.cash_movements (organization_id, id, branch_id, shift_id, movement_type, direction, amount, note, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [tenant.identity.organizationId, movementId, tenant.identity.branchId, shiftId, body.movementType, direction, amount.toFixed(2), note, tenant.identity.userId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'cash_movement_recorded','cash_movement',$4,jsonb_build_object('movement_type',$5::text,'direction',$6::text,'amount',$7::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, movementId, body.movementType, direction, amount],
      );
      return Response.json({ movementId, movementType: body.movementType, amount, direction }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The cash movement could not be recorded.");
  }
}
