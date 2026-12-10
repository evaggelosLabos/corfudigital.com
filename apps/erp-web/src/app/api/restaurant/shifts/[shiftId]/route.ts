import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000000 && Math.round(value * 100) === value * 100;

export async function PATCH(request: Request, context: { params: Promise<{ shiftId: string }> }) {
  try {
    const { shiftId } = await context.params;
    if (!uuidPattern.test(shiftId)) throw new ApiProblem(400, "The shift reference is invalid.");
    const body = await readJsonObject(request);
    const countedCash = body.countedCash;
    if (typeof countedCash !== "number" || !money(countedCash)) throw new ApiProblem(400, "Enter the cash counted at closing.");
    const closingNote = optionalText(body.closingNote, 1000);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "cashier", "waiter"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before closing a waiter shift.");
      const shiftResult = await client.query<{ status: string; waiter_id: string | null; opened_by: string; opening_float: string }>(
        `SELECT status, waiter_id, opened_by, opening_float::text AS opening_float
           FROM erp.business_shifts
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3 FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, shiftId],
      );
      const shift = shiftResult.rows[0];
      if (!shift) throw new ApiProblem(404, "The waiter shift was not found.");
      if (shift.status !== "open") throw new ApiProblem(409, "This shift is already closed.");
      if (tenant.role === "waiter" && shift.opened_by !== tenant.identity.userId && shift.waiter_id) {
        const owner = await client.query<{ user_id: string | null }>(
          `SELECT user_id FROM erp.staff_profiles WHERE organization_id = $1 AND id = $2`,
          [tenant.identity.organizationId, shift.waiter_id],
        );
        if (owner.rows[0]?.user_id !== tenant.identity.userId) throw new ApiProblem(403, "Waiters can close only their own shift.");
      }
      const activeOrders = await client.query(
        `SELECT 1 FROM erp.restaurant_orders WHERE organization_id = $1 AND branch_id = $2 AND shift_id = $3 AND status NOT IN ('paid','voided') LIMIT 1`,
        [tenant.identity.organizationId, tenant.identity.branchId, shiftId],
      );
      if (activeOrders.rowCount) throw new ApiProblem(409, "Close or void the open table orders before closing this shift.");
      const cash = await client.query<{ movements: string }>(
        `SELECT COALESCE(SUM(CASE WHEN movement_type = 'opening_float' THEN 0 WHEN direction = 'in' THEN amount ELSE -amount END), 0)::text AS movements
           FROM erp.cash_movements WHERE organization_id = $1 AND branch_id = $2 AND shift_id = $3`,
        [tenant.identity.organizationId, tenant.identity.branchId, shiftId],
      );
      const expected = Number(shift.opening_float) + Number(cash.rows[0]?.movements ?? 0);
      const variance = Math.round((countedCash - expected) * 100) / 100;
      await client.query(
        `UPDATE erp.business_shifts SET status = 'closed', closed_by = $1, closed_at = now(), expected_cash = $2,
                counted_cash = $3, cash_variance = $4, closing_note = $5
          WHERE organization_id = $6 AND branch_id = $7 AND id = $8`,
        [tenant.identity.userId, expected.toFixed(2), countedCash.toFixed(2), variance.toFixed(2), closingNote, tenant.identity.organizationId, tenant.identity.branchId, shiftId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'shift_closed','business_shift',$4,jsonb_build_object('expected_cash',$5::numeric,'counted_cash',$6::numeric,'variance',$7::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, shiftId, expected, countedCash, variance],
      );
      return Response.json({ shiftId, status: "closed", expectedCash: expected, countedCash, variance });
    });
  } catch (error) {
    return apiError(error, "The waiter shift could not be closed.");
  }
}
