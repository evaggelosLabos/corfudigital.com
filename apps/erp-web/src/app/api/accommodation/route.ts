import { randomBytes, randomUUID } from "node:crypto";
import type { TenantSqlClient } from "@repo/erp-db";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredInteger, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

const readRoles = ["owner", "admin", "manager", "finance", "dispatcher", "staff"] as const;
const writeRoles = ["owner", "admin", "manager", "dispatcher", "staff"] as const;
const unitTypes = ["room", "suite", "apartment", "villa", "bed"] as const;
const sources = ["direct", "phone", "ota", "walk_in", "other"] as const;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function dateOnly(value: unknown, label: string) {
  if (typeof value !== "string" || !datePattern.test(value)) throw new ApiProblem(400, `${label} must be a calendar date.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new ApiProblem(400, `${label} is invalid.`);
  return value;
}

function money(value: unknown, fallback: number) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 999999) throw new ApiProblem(400, "Enter a valid non-negative nightly rate.");
  return Math.round(value * 100) / 100;
}

async function assertUnitAvailable(client: TenantSqlClient, branchId: string, unitId: string, checkIn: string, checkOut: string, party: { adults: number; children: number }, excludeStayId?: string) {
  const unitResult = await client.query(
    `SELECT id, capacity_adults, capacity_children, operational_status, is_active
       FROM erp.accommodation_units WHERE branch_id = $1 AND id = $2 FOR UPDATE`,
    [branchId, unitId],
  );
  const unit = unitResult.rows[0] as { id: string; capacity_adults: number; capacity_children: number; nightly_rate: number | string; operational_status: string; is_active: boolean } | undefined;
  if (!unit || !unit.is_active) throw new ApiProblem(400, "Choose an active room in this branch.");
  if (unit.operational_status !== "active") throw new ApiProblem(409, "This room is unavailable while under maintenance or blocked.");
  if (party.adults > Number(unit.capacity_adults) || party.children > Number(unit.capacity_children)) throw new ApiProblem(400, "The room does not have enough capacity for this party.");
  const conflicts = await client.query(
    `SELECT id FROM erp.accommodation_stays
      WHERE branch_id = $1 AND unit_id = $2 AND status IN ('confirmed','checked_in')
        AND check_in_date < $4::date AND check_out_date > $3::date
        AND ($5::uuid IS NULL OR id <> $5::uuid)
      LIMIT 1`,
    [branchId, unitId, checkIn, checkOut, excludeStayId ?? null],
  );
  if (conflicts.rowCount) throw new ApiProblem(409, "This room already has a stay during those dates.");
  return unit;
}

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, readRoles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view accommodation.");
      const [units, stays] = await Promise.all([
        client.query(
          `SELECT id, unit_code, name, unit_type, capacity_adults, capacity_children, floor_label,
                  nightly_rate, currency, operational_status, housekeeping_status, is_active
             FROM erp.accommodation_units WHERE branch_id = $1
            ORDER BY unit_code LIMIT 500`,
          [tenant.identity.branchId],
        ),
        client.query(
          `SELECT s.id, s.stay_number, s.unit_id, u.unit_code, s.customer_id, s.guest_name, s.guest_phone,
                  s.guest_email, s.check_in_date, s.check_out_date, s.adults, s.children, s.status,
                  s.booking_source, s.nightly_rate, s.total_amount, s.currency, s.notes, s.created_at
             FROM erp.accommodation_stays s LEFT JOIN erp.accommodation_units u
               ON u.organization_id = s.organization_id AND u.branch_id = s.branch_id AND u.id = s.unit_id
            WHERE s.branch_id = $1
            ORDER BY s.check_in_date, s.created_at DESC LIMIT 1000`,
          [tenant.identity.branchId],
        ),
      ]);
      return Response.json({ units: units.rows, stays: stays.rows });
    });
  } catch (error) {
    return apiError(error, "Accommodation could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const kind = body.kind;
    if (kind !== "unit" && kind !== "stay") throw new ApiProblem(400, "Choose a room or stay record.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, writeRoles);
      const branchId = tenant.identity.branchId;
      if (!branchId) throw new ApiProblem(400, "Choose a branch before creating an accommodation record.");
      const id = randomUUID();
      if (kind === "unit") {
        const code = requiredText(body.code, 32).toUpperCase();
        const name = requiredText(body.name, 120);
        if (typeof body.unitType !== "string" || !unitTypes.includes(body.unitType as typeof unitTypes[number])) throw new ApiProblem(400, "Choose a valid room type.");
        const adults = requiredInteger(body.capacityAdults, 1, 100);
        const children = body.capacityChildren === undefined ? 0 : requiredInteger(body.capacityChildren, 0, 100);
        const floor = optionalText(body.floor, 40);
        const rate = money(body.nightlyRate, 0);
        await client.query(
          `INSERT INTO erp.accommodation_units
             (organization_id, id, branch_id, unit_code, name, unit_type, capacity_adults, capacity_children,
              floor_label, nightly_rate, operational_status, housekeeping_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active','ready')`,
          [tenant.identity.organizationId, id, branchId, code, name, body.unitType, adults, children, floor, rate],
        );
        await client.query(
          `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
           VALUES ($1,$2,$3,'accommodation_unit_created','accommodation_unit',$4,jsonb_build_object('code',$5::text,'name',$6::text))`,
          [tenant.identity.organizationId, branchId, tenant.identity.userId, id, code, name],
        );
        return Response.json({ id, code, name, kind }, { status: 201 });
      }

      const guestName = requiredText(body.guestName, 200);
      const checkIn = dateOnly(body.checkInDate, "Check-in");
      const checkOut = dateOnly(body.checkOutDate, "Check-out");
      if (checkOut <= checkIn) throw new ApiProblem(400, "Check-out must be after check-in.");
      const adults = body.adults === undefined ? 1 : requiredInteger(body.adults, 1, 100);
      const children = body.children === undefined ? 0 : requiredInteger(body.children, 0, 100);
      const unitId = optionalText(body.unitId, 36);
      if (unitId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(unitId)) throw new ApiProblem(400, "The selected room is invalid.");
      const status = body.status ?? "confirmed";
      if (status !== "inquiry" && status !== "confirmed") throw new ApiProblem(400, "A new stay must be an inquiry or confirmed booking.");
      const source = body.bookingSource ?? "direct";
      if (typeof source !== "string" || !sources.includes(source as typeof sources[number])) throw new ApiProblem(400, "Choose a valid booking source.");
      const requestedRate = money(body.nightlyRate, 0);
      let rate = requestedRate;
      if (unitId) {
        const unit = await assertUnitAvailable(client, branchId, unitId, checkIn, checkOut, { adults, children });
        if (requestedRate === 0) rate = Number(unit.nightly_rate ?? 0);
      }
      const nights = Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000);
      const total = Math.round(rate * nights * 100) / 100;
      const reference = `ST-${new Date().toISOString().slice(2, 10).replaceAll("-", "")}-${randomBytes(2).toString("hex").toUpperCase()}`;
      await client.query(
        `INSERT INTO erp.accommodation_stays
           (organization_id, id, branch_id, stay_number, unit_id, guest_name, guest_phone, guest_email,
            check_in_date, check_out_date, adults, children, status, booking_source, nightly_rate, total_amount,
            notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [tenant.identity.organizationId, id, branchId, reference, unitId, guestName,
          optionalText(body.guestPhone, 60), optionalText(body.guestEmail, 254), checkIn, checkOut,
          adults, children, status, source, rate, total, optionalText(body.notes, 4000), tenant.identity.userId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'accommodation_stay_created','accommodation_stay',$4,
                 jsonb_build_object('reference',$5::text,'guest',$6::text,'status',$7::text,'check_in',$8::date,'check_out',$9::date,'unit_id',$10::text))`,
        [tenant.identity.organizationId, branchId, tenant.identity.userId, id, reference, guestName, status, checkIn, checkOut, unitId],
      );
      return Response.json({ id, reference, status, kind }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The accommodation record could not be saved.");
  }
}
