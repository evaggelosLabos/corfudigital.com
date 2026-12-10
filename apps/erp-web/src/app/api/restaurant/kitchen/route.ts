import { ApiProblem, apiError, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const stationValue = new URL(request.url).searchParams.get("station");
    if (stationValue && stationValue !== "kitchen" && stationValue !== "bar") throw new ApiProblem(400, "Choose the kitchen or bar station.");
    return await withRequestTenant(async (client, tenant) => {
      if (stationValue === "kitchen") requireRole(tenant, ["owner", "admin", "manager", "cook"]);
      else if (stationValue === "bar") requireRole(tenant, ["owner", "admin", "manager", "bar_staff"]);
      else requireRole(tenant, ["owner", "admin", "manager"]);
      const { rows } = await client.query(
        `SELECT t.id, t.order_id, o.order_number, rt.table_code, t.sequence_number,
                t.station, t.status, t.note, t.sent_at,
                json_agg(json_build_object(
                  'name', ol.item_name,
                  'quantity', tl.quantity,
                  'lineNote', tl.line_note
                ) ORDER BY tl.created_at, tl.id) AS items
           FROM erp.kitchen_tickets t
           JOIN erp.restaurant_orders o
             ON o.organization_id = t.organization_id AND o.id = t.order_id
           JOIN erp.restaurant_tables rt
             ON rt.organization_id = o.organization_id AND rt.id = o.table_id
           JOIN erp.kitchen_ticket_lines tl
             ON tl.organization_id = t.organization_id AND tl.ticket_id = t.id
           JOIN erp.restaurant_order_lines ol
             ON ol.organization_id = tl.organization_id AND ol.id = tl.order_line_id
          WHERE ($1::text IS NULL OR t.station = $1)
            AND t.status IN ('queued','in_progress','ready')
          GROUP BY t.id, o.order_number, rt.table_code
          ORDER BY t.sent_at, t.sequence_number`,
        [stationValue],
      );
      return Response.json({ tickets: rows });
    });
  } catch (error) {
    return apiError(error, "Kitchen tickets could not be loaded.");
  }
}
