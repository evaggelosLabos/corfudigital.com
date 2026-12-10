import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requiredDate, requiredInteger, requiredText, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "staff"]);
      const { rows } = await client.query(
        `SELECT id, guest_name, guest_phone, guest_count, starts_at, duration_minutes,
                table_id, status, occasion, dietary_notes, general_notes
           FROM erp.restaurant_reservations
          ORDER BY starts_at ASC
          LIMIT 200`,
      );
      return Response.json({ reservations: rows });
    });
  } catch (error) {
    return apiError(error, "Restaurant reservations could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const guestName = requiredText(body.guestName, 160);
    const guestPhone = optionalText(body.guestPhone, 48);
    const guestCount = requiredInteger(body.guestCount, 1, 99);
    const startsAt = requiredDate(body.startsAt);
    const durationMinutes = body.durationMinutes === undefined ? 120 : requiredInteger(body.durationMinutes, 15, 720);
    const tableId = optionalText(body.tableId, 64);
    if (tableId && !uuidPattern.test(tableId)) throw new ApiProblem(400, "The selected table is invalid.");
    const occasion = optionalText(body.occasion, 240);
    const dietaryNotes = optionalText(body.dietaryNotes, 1000);
    const generalNotes = optionalText(body.notes, 2000);

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before creating a reservation.");
      const reservationId = randomUUID();
      const reservation = await client.query<{ id: string; status: string; starts_at: Date }>(
        `INSERT INTO erp.restaurant_reservations
           (organization_id, id, branch_id, table_id, guest_name, guest_phone, guest_count,
            starts_at, duration_minutes, status, occasion, dietary_notes, general_notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'confirmed',$10,$11,$12,$13)
         RETURNING id, status, starts_at`,
        [tenant.identity.organizationId, reservationId, tenant.identity.branchId, tableId, guestName, guestPhone, guestCount, startsAt, durationMinutes, occasion, dietaryNotes, generalNotes, tenant.identity.userId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'created','restaurant_reservation',$4,jsonb_build_object('status','confirmed','guest_count',$5::integer))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, reservationId, guestCount],
      );
      return Response.json({ reservation: reservation.rows[0] }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The reservation could not be saved.");
  }
}
