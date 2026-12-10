import { apiError, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "cook", "bar_staff", "staff"]);
      const { rows } = await client.query(
        `SELECT t.id, t.table_code, t.section, t.capacity, t.layout_order,
                active.order_id,
                COALESCE(active.status, 'free') AS status,
                COALESCE(active.item_count, 0)::integer AS item_count
           FROM erp.restaurant_tables t
           LEFT JOIN LATERAL (
             SELECT o.id AS order_id, o.status, COALESCE(SUM(l.quantity), 0)::integer AS item_count
               FROM erp.restaurant_orders o
               LEFT JOIN erp.restaurant_order_lines l
                 ON l.organization_id = o.organization_id AND l.order_id = o.id
              WHERE o.organization_id = t.organization_id
                AND o.branch_id = t.branch_id
                AND o.table_id = t.id
                AND o.status NOT IN ('paid','voided')
              GROUP BY o.id, o.status, o.opened_at
              ORDER BY o.opened_at DESC
              LIMIT 1
           ) active ON true
          WHERE t.is_active
          ORDER BY t.layout_order, t.section, t.table_code`,
      );
      return Response.json({ tables: rows });
    });
  } catch (error) {
    return apiError(error, "Restaurant tables could not be loaded.");
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json() as { tableIds?: unknown };
    if (!Array.isArray(body.tableIds) || body.tableIds.length > 200 || body.tableIds.some((id) => typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
      return Response.json({ error: "The table layout is invalid." }, { status: 400 });
    }
    const tableIds = body.tableIds as string[];
    if (new Set(tableIds).size !== tableIds.length) return Response.json({ error: "The table layout contains duplicates." }, { status: 400 });
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager"]);
      if (!tenant.identity.branchId) return Response.json({ error: "Choose a branch before saving the floor layout." }, { status: 400 });
      const current = await client.query<{ id: string }>(
        `SELECT id FROM erp.restaurant_tables WHERE organization_id = $1 AND branch_id = $2 AND is_active ORDER BY id FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId],
      );
      const currentIds = new Set(current.rows.map((table) => table.id));
      if (currentIds.size !== tableIds.length || tableIds.some((id) => !currentIds.has(id))) {
        return Response.json({ error: "Reload the floor before saving; the active table list has changed." }, { status: 409 });
      }
      if (tableIds.length) {
        await client.query(
          `WITH requested AS (
             SELECT id, ordinal::integer AS layout_order
               FROM unnest($3::uuid[]) WITH ORDINALITY AS rows(id, ordinal)
           )
           UPDATE erp.restaurant_tables AS table_row
              SET layout_order = requested.layout_order, updated_at = now()
             FROM requested
            WHERE table_row.organization_id = $1 AND table_row.branch_id = $2 AND table_row.id = requested.id`,
          [tenant.identity.organizationId, tenant.identity.branchId, tableIds],
        );
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'floor_layout_saved','restaurant_floor',$4,jsonb_build_object('table_count',$5::integer,'table_ids',$6::jsonb))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, tenant.identity.branchId, tableIds.length, JSON.stringify(tableIds)],
      );
      return Response.json({ saved: true, tableCount: tableIds.length });
    });
  } catch (error) {
    return apiError(error, "The floor layout could not be saved.");
  }
}
