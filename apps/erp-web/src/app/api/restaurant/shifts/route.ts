import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000000 && Math.round(value * 100) === value * 100;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "staff"]);
      const [waiters, registers, shifts] = await Promise.all([
        client.query(`SELECT id, display_name, phone, user_id FROM erp.staff_profiles WHERE job_category = 'waiter' AND is_active ORDER BY display_name`),
        client.query(`SELECT id, register_code, name FROM erp.pos_registers WHERE is_active ORDER BY name`),
        client.query(
          `SELECT s.id, s.waiter_id, w.display_name AS waiter_name, s.register_id, r.name AS register_name,
                  s.status, s.opening_float::text AS opening_float, s.expected_cash::text AS expected_cash,
                  s.counted_cash::text AS counted_cash, s.cash_variance::text AS cash_variance,
                  s.opened_at, s.closed_at, s.closing_note,
                  (s.opening_float + COALESCE(SUM(CASE WHEN movement.movement_type = 'opening_float' THEN 0 WHEN movement.direction = 'in' THEN movement.amount ELSE -movement.amount END), 0))::text AS current_cash
             FROM erp.business_shifts s
             JOIN erp.pos_registers r ON r.organization_id = s.organization_id AND r.id = s.register_id
             LEFT JOIN erp.staff_profiles w ON w.organization_id = s.organization_id AND w.id = s.waiter_id
             LEFT JOIN erp.cash_movements movement ON movement.organization_id = s.organization_id AND movement.shift_id = s.id
            WHERE s.branch_id = $1 AND ($2 IN ('owner','admin','manager','cashier') OR s.opened_by = $3 OR w.user_id = $3)
            GROUP BY s.id, w.display_name, r.name
            ORDER BY (s.status = 'open') DESC, s.opened_at DESC
            LIMIT 100`,
          [tenant.identity.branchId, tenant.role, tenant.identity.userId],
        ),
      ]);
      return Response.json({ waiters: waiters.rows, registers: registers.rows, shifts: shifts.rows });
    });
  } catch (error) {
    return apiError(error, "Restaurant shifts could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (typeof body.waiterId !== "string" || !uuidPattern.test(body.waiterId)) throw new ApiProblem(400, "Choose a waiter for this shift.");
    if (typeof body.registerId !== "string" || !uuidPattern.test(body.registerId)) throw new ApiProblem(400, "Choose a cash register.");
    const openingFloat = body.openingFloat;
    if (typeof openingFloat !== "number" || !money(openingFloat)) throw new ApiProblem(400, "Enter a valid opening cash float.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "cashier", "waiter"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before opening a waiter shift.");
      const waiter = await client.query<{ id: string; user_id: string | null }>(
        `SELECT id, user_id FROM erp.staff_profiles
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3 AND job_category = 'waiter' AND is_active
          FOR SHARE`,
        [tenant.identity.organizationId, tenant.identity.branchId, body.waiterId],
      );
      if (!waiter.rows[0]) throw new ApiProblem(404, "The selected waiter is not active in this branch.");
      if (tenant.role === "waiter" && waiter.rows[0].user_id !== tenant.identity.userId) throw new ApiProblem(403, "Waiters can open only their own shift.");
      const register = await client.query(
        `SELECT id FROM erp.pos_registers WHERE organization_id = $1 AND branch_id = $2 AND id = $3 AND is_active FOR SHARE`,
        [tenant.identity.organizationId, tenant.identity.branchId, body.registerId],
      );
      if (!register.rowCount) throw new ApiProblem(404, "The selected register is not active in this branch.");
      const shiftId = randomUUID();
      try {
        await client.query(
          `INSERT INTO erp.business_shifts (organization_id, id, branch_id, register_id, waiter_id, opened_by, opening_float)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [tenant.identity.organizationId, shiftId, tenant.identity.branchId, body.registerId, body.waiterId, tenant.identity.userId, openingFloat.toFixed(2)],
        );
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && String(error.code) === "23505") throw new ApiProblem(409, "This waiter already has an open shift.");
        throw error;
      }
      if (openingFloat > 0) {
        await client.query(
          `INSERT INTO erp.cash_movements (organization_id, branch_id, shift_id, movement_type, direction, amount, recorded_by, note)
           VALUES ($1,$2,$3,'opening_float','in',$4,$5,'Opening float')`,
          [tenant.identity.organizationId, tenant.identity.branchId, shiftId, openingFloat.toFixed(2), tenant.identity.userId],
        );
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'shift_opened','business_shift',$4,jsonb_build_object('waiter_id',$5::text,'opening_float',$6::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, shiftId, body.waiterId, openingFloat],
      );
      return Response.json({ shiftId, status: "open" }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The waiter shift could not be opened.");
  }
}
