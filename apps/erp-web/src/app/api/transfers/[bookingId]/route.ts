import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

const statuses = new Set(["confirmed", "needs_driver", "driver_assigned", "on_the_way", "completed", "cancelled"]);
const transitions: Record<string, string[]> = {
  confirmed: ["driver_assigned", "cancelled"],
  needs_driver: ["driver_assigned", "cancelled"],
  driver_assigned: ["on_the_way", "cancelled"],
  on_the_way: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export async function PATCH(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  try {
    const { bookingId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) throw new ApiProblem(400, "The transfer booking id is invalid.");
    const body = await readJsonObject(request);
    const hasAssignment = Object.hasOwn(body, "driverId") || Object.hasOwn(body, "vehicleId");
    const status = body.status === undefined ? undefined : String(body.status);
    if (status !== undefined && !statuses.has(status)) throw new ApiProblem(400, "The transfer status is invalid.");
    if (!hasAssignment && status === undefined) throw new ApiProblem(400, "Provide a status or a driver and vehicle assignment.");

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before updating a transfer.");
      const current = await client.query<{ status: string; passenger_count: number; driver_id: string | null; vehicle_id: string | null }>(
        `SELECT status, passenger_count, driver_id, vehicle_id FROM erp.transfer_bookings
          WHERE id = $1 AND branch_id = $2 FOR UPDATE`,
        [bookingId, tenant.identity.branchId],
      );
      const booking = current.rows[0];
      if (!booking) throw new ApiProblem(404, "Transfer booking not found.");
      if (["completed", "cancelled"].includes(booking.status)) throw new ApiProblem(409, "A completed or cancelled transfer cannot be changed.");

      let driverId: string | null | undefined;
      let vehicleId: string | null | undefined;
      if (hasAssignment) {
        if (typeof body.driverId !== "string" || typeof body.vehicleId !== "string") throw new ApiProblem(400, "Choose both a driver and a vehicle.");
        driverId = body.driverId;
        vehicleId = body.vehicleId;
        const [driver, vehicle] = await Promise.all([
          client.query(`SELECT id FROM erp.staff_profiles WHERE id = $1 AND branch_id = $2 AND job_category = 'driver' AND is_active = true`, [driverId, tenant.identity.branchId]),
          client.query<{ passenger_capacity: number }>(`SELECT passenger_capacity FROM erp.vehicles WHERE id = $1 AND branch_id = $2 AND status IN ('available','in_service')`, [vehicleId, tenant.identity.branchId]),
        ]);
        if (!driver.rows[0]) throw new ApiProblem(400, "The selected driver is not active in this branch.");
        const selectedVehicle = vehicle.rows[0];
        if (!selectedVehicle) throw new ApiProblem(400, "The selected vehicle is not available in this branch.");
        if (selectedVehicle.passenger_capacity < booking.passenger_count) throw new ApiProblem(400, "The selected vehicle does not have enough passenger seats.");
      }

      if (status !== undefined && !transitions[booking.status]?.includes(status)) throw new ApiProblem(409, `Cannot change a transfer from ${booking.status} to ${status}.`);
      const nextStatus = status ?? (hasAssignment ? "driver_assigned" : booking.status);
      if (nextStatus === "driver_assigned" && (!(driverId ?? booking.driver_id) || !(vehicleId ?? booking.vehicle_id))) {
        throw new ApiProblem(409, "Assign both a driver and a vehicle before marking the transfer as assigned.");
      }
      const updated = await client.query(
        `UPDATE erp.transfer_bookings
            SET driver_id = COALESCE($1, driver_id), vehicle_id = COALESCE($2, vehicle_id),
                status = $3, updated_at = now()
          WHERE id = $4 AND branch_id = $5
          RETURNING id, reference, service_at, guest_name, guest_phone, pickup, destination,
                    passenger_count, arrival_reference, driver_id, vehicle_id, status, quoted_total, currency`,
        [driverId ?? null, vehicleId ?? null, nextStatus, bookingId, tenant.identity.branchId],
      );
      const result = updated.rows[0];
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
         VALUES ($1,$2,$3,$4,'transfer_booking',$5,jsonb_build_object('status',$6::text),jsonb_build_object('status',$7::text,'driver_id',$8::text,'vehicle_id',$9::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, hasAssignment ? "assigned" : "status_changed", bookingId, booking.status, nextStatus, driverId ?? null, vehicleId ?? null],
      );
      return Response.json({ booking: result });
    });
  } catch (error) {
    return apiError(error, "The transfer could not be updated.");
  }
}
