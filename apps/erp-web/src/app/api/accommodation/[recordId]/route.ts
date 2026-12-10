import type { TenantSqlClient } from "@repo/erp-db";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const writeRoles = ["owner", "admin", "manager", "dispatcher", "staff"] as const;
const stayTransitions: Record<string, readonly string[]> = {
  inquiry: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["checked_out"],
  checked_out: [], cancelled: [], no_show: [],
};
const housekeepingTransitions: Record<string, readonly string[]> = {
  ready: ["dirty"], dirty: ["cleaning"], cleaning: ["inspected"], inspected: ["ready"],
};

async function assertRoomAvailable(
  client: TenantSqlClient,
  branchId: string,
  unitId: string,
  dates: { checkIn: string; checkOut: string; adults: number; children: number },
  excludeStayId: string,
) {
  const result = await client.query(
    `SELECT id, capacity_adults, capacity_children, operational_status, is_active, housekeeping_status
       FROM erp.accommodation_units WHERE branch_id = $1 AND id = $2 FOR UPDATE`,
    [branchId, unitId],
  );
  const room = result.rows[0] as { id: string; capacity_adults: number; capacity_children: number; operational_status: string; is_active: boolean; housekeeping_status: string } | undefined;
  if (!room || !room.is_active) throw new ApiProblem(400, "Choose an active room in this branch.");
  if (room.operational_status !== "active") throw new ApiProblem(409, "This room is unavailable while under maintenance or blocked.");
  if (dates.adults > Number(room.capacity_adults) || dates.children > Number(room.capacity_children)) throw new ApiProblem(400, "The room does not have enough capacity for this party.");
  const overlap = await client.query(
    `SELECT id FROM erp.accommodation_stays
      WHERE branch_id = $1 AND unit_id = $2 AND status IN ('confirmed','checked_in')
        AND check_in_date < $4::date AND check_out_date > $3::date AND id <> $5
      LIMIT 1`,
    [branchId, unitId, dates.checkIn, dates.checkOut, excludeStayId],
  );
  if (overlap.rowCount) throw new ApiProblem(409, "This room already has a stay during those dates.");
  return room;
}

export async function PATCH(request: Request, context: { params: Promise<{ recordId: string }> }) {
  try {
    const { recordId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recordId)) throw new ApiProblem(400, "The accommodation record is invalid.");
    const body = await readJsonObject(request);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, writeRoles);
      const branchId = tenant.identity.branchId;
      if (!branchId) throw new ApiProblem(400, "Choose a branch before updating accommodation.");
      const kind = body.kind;
      if (kind === "stay") {
        const selected = await client.query(
          `SELECT id, stay_number, unit_id, guest_name, check_in_date, check_out_date, adults, children, status
             FROM erp.accommodation_stays WHERE branch_id = $1 AND id = $2 FOR UPDATE`,
          [branchId, recordId],
        );
        const stay = selected.rows[0] as { id: string; stay_number: string; unit_id: string | null; guest_name: string; check_in_date: string; check_out_date: string; adults: number; children: number; status: string } | undefined;
        if (!stay) throw new ApiProblem(404, "Stay not found in this branch.");
        const requestedStatus = body.status;
        const requestedUnit = body.unitId === undefined ? undefined : optionalText(body.unitId, 36);
        if (requestedUnit && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedUnit)) throw new ApiProblem(400, "The selected room is invalid.");
        if (requestedStatus !== undefined && (typeof requestedStatus !== "string" || !stayTransitions[stay.status]?.includes(requestedStatus))) throw new ApiProblem(409, `A stay cannot move from ${stay.status} to ${String(requestedStatus)}.`);
        const nextUnitId = requestedUnit === undefined ? stay.unit_id : requestedUnit;
        const isBlocking = (requestedStatus ?? stay.status) === "confirmed" || (requestedStatus ?? stay.status) === "checked_in";
        let room: { housekeeping_status: string } | undefined;
        if (nextUnitId && (requestedUnit !== undefined || isBlocking)) {
          room = await assertRoomAvailable(client, branchId, nextUnitId, {
            checkIn: String(stay.check_in_date).slice(0, 10), checkOut: String(stay.check_out_date).slice(0, 10),
            adults: Number(stay.adults), children: Number(stay.children),
          }, stay.id);
        }
        if (requestedStatus === "checked_in") {
          if (!nextUnitId) throw new ApiProblem(409, "Assign a room before checking the guest in.");
          if (!room) room = await assertRoomAvailable(client, branchId, nextUnitId, {
            checkIn: String(stay.check_in_date).slice(0, 10), checkOut: String(stay.check_out_date).slice(0, 10),
            adults: Number(stay.adults), children: Number(stay.children),
          }, stay.id);
          if (!["ready", "inspected"].includes(room.housekeeping_status)) throw new ApiProblem(409, "The room must be ready or inspected before check-in.");
        }
        const nextStatus = requestedStatus ?? stay.status;
        await client.query(
          `UPDATE erp.accommodation_stays SET unit_id = $3, status = $4
            WHERE branch_id = $1 AND id = $2`,
          [branchId, stay.id, nextUnitId, nextStatus],
        );
        if (requestedStatus === "checked_out" && stay.unit_id) {
          await client.query(
            `UPDATE erp.accommodation_units SET housekeeping_status = 'dirty'
              WHERE branch_id = $1 AND id = $2`,
            [branchId, stay.unit_id],
          );
        }
        await client.query(
          `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
           VALUES ($1,$2,$3,'accommodation_stay_updated','accommodation_stay',$4,
             jsonb_build_object('status',$5::text,'unit_id',$6::text), jsonb_build_object('status',$7::text,'unit_id',$8::text))`,
          [tenant.identity.organizationId, branchId, tenant.identity.userId, stay.id, stay.status, stay.unit_id, nextStatus, nextUnitId],
        );
        return Response.json({ id: stay.id, reference: stay.stay_number, status: nextStatus, unitId: nextUnitId });
      }

      if (kind === "unit") {
        const selected = await client.query(
          `SELECT id, unit_code, operational_status, housekeeping_status FROM erp.accommodation_units
            WHERE branch_id = $1 AND id = $2 FOR UPDATE`,
          [branchId, recordId],
        );
        const unit = selected.rows[0] as { id: string; unit_code: string; operational_status: string; housekeeping_status: string } | undefined;
        if (!unit) throw new ApiProblem(404, "Room not found in this branch.");
        const nextHousekeeping = body.housekeepingStatus;
        const nextOperational = body.operationalStatus;
        if (nextHousekeeping === undefined && nextOperational === undefined) throw new ApiProblem(400, "Choose a room status to update.");
        if (nextHousekeeping !== undefined && (typeof nextHousekeeping !== "string" || !housekeepingTransitions[unit.housekeeping_status]?.includes(nextHousekeeping))) throw new ApiProblem(409, `Housekeeping cannot move from ${unit.housekeeping_status} to ${String(nextHousekeeping)}.`);
        if (nextHousekeeping !== undefined) {
          const checkedIn = await client.query(
            `SELECT id FROM erp.accommodation_stays WHERE branch_id = $1 AND unit_id = $2 AND status = 'checked_in' LIMIT 1`,
            [branchId, unit.id],
          );
          if (checkedIn.rowCount) throw new ApiProblem(409, "Housekeeping cannot advance while a guest is checked in.");
        }
        if (nextOperational !== undefined && !["active", "maintenance", "blocked"].includes(String(nextOperational))) throw new ApiProblem(400, "Choose a valid operational status.");
        if (nextOperational && nextOperational !== "active") {
          const occupied = await client.query(
            `SELECT id FROM erp.accommodation_stays WHERE branch_id = $1 AND unit_id = $2 AND status = 'checked_in' LIMIT 1`,
            [branchId, unit.id],
          );
          if (occupied.rowCount) throw new ApiProblem(409, "A room with a checked-in guest cannot be blocked or put into maintenance.");
        }
        const operational = nextOperational ?? unit.operational_status;
        const housekeeping = nextHousekeeping ?? unit.housekeeping_status;
        await client.query(
          `UPDATE erp.accommodation_units SET operational_status = $3, housekeeping_status = $4 WHERE branch_id = $1 AND id = $2`,
          [branchId, unit.id, operational, housekeeping],
        );
        await client.query(
          `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
           VALUES ($1,$2,$3,'accommodation_unit_updated','accommodation_unit',$4,
             jsonb_build_object('operational_status',$5::text,'housekeeping_status',$6::text),
             jsonb_build_object('operational_status',$7::text,'housekeeping_status',$8::text))`,
          [tenant.identity.organizationId, branchId, tenant.identity.userId, unit.id, unit.operational_status, unit.housekeeping_status, operational, housekeeping],
        );
        return Response.json({ id: unit.id, code: unit.unit_code, operationalStatus: operational, housekeepingStatus: housekeeping });
      }
      throw new ApiProblem(400, "Choose a stay or room record.");
    });
  } catch (error) {
    return apiError(error, "Accommodation could not be updated.");
  }
}
