import { ApiProblem, apiError, withRequestTenant } from "@/lib/tenant-api";
import { requireOrderRole } from "@/lib/restaurant-order-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type UnsentLine = { id: string; item_name: string; kitchen_station: "kitchen" | "bar"; quantity: string; sent_quantity: string; line_note: string | null };

export async function POST(_request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!uuidPattern.test(orderId)) throw new ApiProblem(400, "The order reference is invalid.");
    return await withRequestTenant(async (client, tenant) => {
      requireOrderRole(tenant);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before sending a kitchen ticket.");
      const order = await client.query<{ status: string }>(
        `SELECT status FROM erp.restaurant_orders
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3
          FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      const current = order.rows[0];
      if (!current) throw new ApiProblem(404, "The table order was not found.");
      if (["paid", "voided", "bill_requested"].includes(current.status)) throw new ApiProblem(409, "This order is closed to kitchen updates.");

      const unsent = await client.query<UnsentLine>(
        `SELECT id, item_name, kitchen_station, quantity::text AS quantity,
                sent_quantity::text AS sent_quantity, line_note
           FROM erp.restaurant_order_lines
          WHERE organization_id = $1 AND branch_id = $2 AND order_id = $3
            AND quantity > sent_quantity
          ORDER BY created_at, id
          FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      if (!unsent.rows.length) throw new ApiProblem(409, "All order items have already been sent.");

      const tickets: Array<{ id: string; station: string; sequenceNumber: number; lineCount: number }> = [];
      for (const station of ["kitchen", "bar"] as const) {
        const stationLines = unsent.rows.filter((line) => line.kitchen_station === station);
        if (!stationLines.length) continue;
        const sequence = await client.query<{ next_sequence: number }>(
          `SELECT COALESCE(MAX(sequence_number), 0)::integer + 1 AS next_sequence
             FROM erp.kitchen_tickets
            WHERE organization_id = $1 AND order_id = $2 AND station = $3`,
          [tenant.identity.organizationId, orderId, station],
        );
        const sequenceNumber = sequence.rows[0]?.next_sequence ?? 1;
        const ticket = await client.query<{ id: string }>(
          `INSERT INTO erp.kitchen_tickets
             (organization_id, branch_id, order_id, sequence_number, station, note, sent_by)
           VALUES ($1,$2,$3,$4,$5,(SELECT kitchen_note FROM erp.restaurant_orders WHERE organization_id = $1 AND id = $3),$6)
           RETURNING id`,
          [tenant.identity.organizationId, tenant.identity.branchId, orderId, sequenceNumber, station, tenant.identity.userId],
        );
        const ticketId = ticket.rows[0]?.id;
        if (!ticketId) throw new Error("Kitchen ticket insert returned no row.");
        for (const line of stationLines) {
          const quantityToSend = Number(line.quantity) - Number(line.sent_quantity);
          await client.query(
            `INSERT INTO erp.kitchen_ticket_lines (organization_id, branch_id, ticket_id, order_line_id, quantity, line_note)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [tenant.identity.organizationId, tenant.identity.branchId, ticketId, line.id, quantityToSend, line.line_note],
          );
          await client.query(
            `UPDATE erp.restaurant_order_lines SET sent_quantity = quantity
              WHERE organization_id = $1 AND branch_id = $2 AND id = $3`,
            [tenant.identity.organizationId, tenant.identity.branchId, line.id],
          );
        }
        tickets.push({ id: ticketId, station, sequenceNumber, lineCount: stationLines.length });
      }

      await client.query(
        `UPDATE erp.restaurant_orders SET status = 'sent_to_kitchen'
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'kitchen_tickets_sent','restaurant_order',$4,jsonb_build_object('tickets',$5::jsonb))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, orderId, JSON.stringify(tickets.map(({ station, sequenceNumber, lineCount }) => ({ station, sequenceNumber, lineCount })))],
      );
      return Response.json({ orderId, status: "sent_to_kitchen", tickets });
    });
  } catch (error) {
    return apiError(error, "The kitchen ticket could not be sent.");
  }
}
