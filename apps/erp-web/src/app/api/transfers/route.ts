import { randomBytes } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requiredDate, requiredInteger, requiredText, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher", "staff"]);
      const { rows } = await client.query(
        `SELECT b.id, b.reference, b.service_at, b.guest_name, b.guest_phone, b.pickup, b.destination,
                b.passenger_count, b.arrival_reference, b.driver_id, b.vehicle_id, b.status, b.quoted_total, b.currency,
                s.display_name AS driver_name, concat_ws(' ',v.make,v.model,v.registration) AS vehicle_label
           FROM erp.transfer_bookings b
           LEFT JOIN erp.staff_profiles s ON s.id = b.driver_id AND s.branch_id = b.branch_id
           LEFT JOIN erp.vehicles v ON v.id = b.vehicle_id AND v.branch_id = b.branch_id
          ORDER BY service_at ASC
          LIMIT 200`,
      );
      return Response.json({ bookings: rows });
    });
  } catch (error) {
    return apiError(error, "Transfer bookings could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const guestName = requiredText(body.guestName, 160);
    const guestPhone = optionalText(body.guestPhone, 48);
    const pickup = requiredText(body.pickup, 300);
    const destination = requiredText(body.destination, 300);
    const serviceAt = requiredDate(body.serviceAt);
    const passengerCount = requiredInteger(body.passengerCount, 1, 99);
    const arrivalReference = optionalText(body.arrivalReference, 80);
    const notes = optionalText(body.notes, 2000);

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before creating a transfer.");
      const reference = `CDT-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
      const booking = await client.query<{ id: string; reference: string; status: string }>(
        `INSERT INTO erp.transfer_bookings
           (organization_id, branch_id, reference, service_at, guest_name, guest_phone,
            pickup, destination, passenger_count, arrival_reference, status, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'needs_driver',$11,$12)
         RETURNING id, reference, status`,
        [tenant.identity.organizationId, tenant.identity.branchId, reference, serviceAt, guestName, guestPhone, pickup, destination, passengerCount, arrivalReference, notes, tenant.identity.userId],
      );
      const created = booking.rows[0];
      if (!created) throw new Error("Transfer insert returned no row.");
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'created','transfer_booking',$4,jsonb_build_object('reference',$5::text,'status',$6::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, created.id, created.reference, created.status],
      );
      return Response.json({ booking: created }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The transfer could not be saved.");
  }
}
