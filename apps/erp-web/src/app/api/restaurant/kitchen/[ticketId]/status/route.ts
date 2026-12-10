import { ApiProblem, apiError, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const nextStatus: Record<string, string> = { queued: "in_progress", in_progress: "ready", ready: "served" };

export async function PATCH(request: Request, context: { params: Promise<{ ticketId: string }> }) {
  try {
    const { ticketId } = await context.params;
    if (!uuidPattern.test(ticketId)) throw new ApiProblem(400, "The kitchen ticket reference is invalid.");
    const body = await request.json() as { status?: unknown };
    if (body.status !== "in_progress" && body.status !== "ready" && body.status !== "served") throw new ApiProblem(400, "Choose a valid next kitchen status.");
    return await withRequestTenant(async (client, tenant) => {
      const ticket = await client.query<{ status: string; station: string }>(
        `SELECT status, station FROM erp.kitchen_tickets WHERE id = $1 FOR UPDATE`, [ticketId],
      );
      const current = ticket.rows[0];
      if (!current) throw new ApiProblem(404, "The kitchen ticket was not found.");
      if (current.station === "kitchen") requireRole(tenant, ["owner", "admin", "manager", "cook"]);
      else requireRole(tenant, ["owner", "admin", "manager", "bar_staff"]);
      if (nextStatus[current.status] !== body.status) throw new ApiProblem(409, "The kitchen ticket must move through its next status in order.");
      await client.query(`UPDATE erp.kitchen_tickets SET status = $1, completed_at = CASE WHEN $1 = 'served' THEN now() ELSE completed_at END WHERE id = $2`, [body.status, ticketId]);
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         SELECT organization_id, branch_id, $1, 'kitchen_ticket_status_changed', 'kitchen_ticket', id,
                jsonb_build_object('status',$2::text)
           FROM erp.kitchen_tickets WHERE id = $3`,
        [tenant.identity.userId, body.status, ticketId],
      );
      return Response.json({ ticketId, status: body.status });
    });
  } catch (error) {
    return apiError(error, "The kitchen ticket status could not be changed.");
  }
}
