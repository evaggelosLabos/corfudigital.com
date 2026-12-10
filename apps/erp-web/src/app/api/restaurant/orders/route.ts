import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, readJsonObject, requiredInteger, requireRole, withRequestTenant } from "@/lib/tenant-api";
import { centsAsDecimal, loadMenuSnapshot, moneyCents, newOrderNumber, parseOrderLines, requireOrderRole } from "@/lib/restaurant-order-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireOrderRole(tenant);
      const { rows } = await client.query<{
        id: string; order_number: string; table_id: string; table_code: string; shift_id: string;
        guest_count: number; status: string; kitchen_note: string | null; opened_at: Date;
        subtotal: string; lines: Array<{ id: string; itemId: string; name: string; unitPrice: string; quantity: number; sentQuantity: number; note: string }>;
      }>(
        `SELECT o.id, o.order_number, o.table_id, t.table_code, o.shift_id, o.guest_count,
                o.status, o.kitchen_note, o.subtotal::text AS subtotal, o.opened_at,
                COALESCE(jsonb_agg(jsonb_build_object(
                  'id', l.id, 'itemId', l.catalog_item_id, 'name', l.item_name,
                  'unitPrice', l.unit_price::text, 'quantity', l.quantity,
                  'sentQuantity', l.sent_quantity, 'note', COALESCE(l.line_note, '')
                ) ORDER BY l.created_at, l.id) FILTER (WHERE l.id IS NOT NULL), '[]'::jsonb) AS lines
           FROM erp.restaurant_orders o
           JOIN erp.restaurant_tables t
             ON t.organization_id = o.organization_id AND t.id = o.table_id
           LEFT JOIN erp.restaurant_order_lines l
             ON l.organization_id = o.organization_id AND l.order_id = o.id
          WHERE o.status NOT IN ('paid','voided')
          GROUP BY o.id, t.table_code
          ORDER BY o.opened_at DESC
          LIMIT 200`,
      );
      return Response.json({ orders: rows.map((order) => ({
        id: order.id, orderNumber: order.order_number, tableId: order.table_id, tableCode: order.table_code,
        shiftId: order.shift_id, guestCount: order.guest_count, status: order.status, kitchenNote: order.kitchen_note,
        subtotal: Number(order.subtotal), openedAt: order.opened_at, lines: order.lines.map((line) => ({
          ...line, unitPrice: Number(line.unitPrice), quantity: Number(line.quantity), sentQuantity: Number(line.sentQuantity),
        })),
      })) });
    });
  } catch (error) {
    return apiError(error, "Restaurant orders could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (typeof body.tableId !== "string" || !uuidPattern.test(body.tableId)) throw new ApiProblem(400, "Choose a valid restaurant table.");
    if (body.shiftId !== undefined && (typeof body.shiftId !== "string" || !uuidPattern.test(body.shiftId))) throw new ApiProblem(400, "Choose a valid waiter shift.");
    const guestCount = body.guestCount === undefined ? 1 : requiredInteger(body.guestCount, 1, 99);
    const kitchenNote = typeof body.kitchenNote === "string" ? body.kitchenNote.trim().slice(0, 1000) : null;
    const lines = parseOrderLines(body.items);

    return await withRequestTenant(async (client, tenant) => {
      requireOrderRole(tenant);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before opening a table order.");
      const table = await client.query<{ id: string }>(
        `SELECT id FROM erp.restaurant_tables
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3 AND is_active = true
          FOR SHARE`,
        [tenant.identity.organizationId, tenant.identity.branchId, body.tableId],
      );
      if (!table.rowCount) throw new ApiProblem(404, "That table is not available in the selected branch.");

      const shift = await client.query<{ id: string; waiter_id: string | null }>(
        `SELECT id, waiter_id FROM erp.business_shifts
          WHERE organization_id = $1 AND branch_id = $2 AND status = 'open'
            AND ($4::uuid IS NULL OR id = $4::uuid)
            AND ($5::text IN ('owner','admin','manager','cashier') AND $4::uuid IS NOT NULL OR opened_by = $3 OR waiter_id IN (
              SELECT id FROM erp.staff_profiles WHERE organization_id = $1 AND branch_id = $2 AND user_id = $3 AND job_category = 'waiter' AND is_active
            ))
          ORDER BY opened_at DESC LIMIT 1 FOR SHARE`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, body.shiftId ?? null, tenant.role],
      );
      const shiftId = shift.rows[0]?.id;
      if (!shiftId) throw new ApiProblem(409, "Open a POS shift before taking table orders.");

      const menu = await loadMenuSnapshot(client, tenant, lines);
      const totalCents = lines.reduce((sum, line) => sum + moneyCents(menu.get(line.catalogItemId)!.unit_price) * line.quantity, 0);
      const orderId = randomUUID();
      const orderNumber = newOrderNumber();
      const waiter = await client.query<{ id: string }>(
        `SELECT id FROM erp.staff_profiles
          WHERE organization_id = $1 AND branch_id = $2 AND user_id = $3 AND job_category = 'waiter' AND is_active = true
          LIMIT 1`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId],
      );
      const order = await client.query<{ id: string; order_number: string; status: string; total: string }>(
        `INSERT INTO erp.restaurant_orders
           (organization_id, id, branch_id, order_number, table_id, shift_id, waiter_id, guest_count,
            status, kitchen_note, subtotal, tax_total, total, currency, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'draft',$9,$10,NULL,$10,'EUR',$11)
         RETURNING id, order_number, status, total::text AS total`,
        [tenant.identity.organizationId, orderId, tenant.identity.branchId, orderNumber, body.tableId, shiftId, shift.rows[0]?.waiter_id ?? waiter.rows[0]?.id ?? null, guestCount, kitchenNote, centsAsDecimal(totalCents), tenant.identity.userId],
      );

      for (const line of lines) {
        const item = menu.get(line.catalogItemId)!;
        const unitCents = moneyCents(item.unit_price);
        await client.query(
          `INSERT INTO erp.restaurant_order_lines
             (organization_id, branch_id, order_id, catalog_item_id, item_name, kitchen_station,
              unit_price, quantity, sent_quantity, line_note, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,$9,$10)`,
          [tenant.identity.organizationId, tenant.identity.branchId, orderId, item.id, item.name, item.kitchen_station, centsAsDecimal(unitCents), line.quantity, line.note, centsAsDecimal(unitCents * line.quantity)],
        );
      }

      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'created','restaurant_order',$4,jsonb_build_object('order_number',$5::text,'table_id',$6::text,'item_count',$7::integer))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, orderId, orderNumber, body.tableId, lines.reduce((sum, line) => sum + line.quantity, 0)],
      );
      return Response.json({ order: order.rows[0], tax: "unconfigured" }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The restaurant order could not be saved.");
  }
}
