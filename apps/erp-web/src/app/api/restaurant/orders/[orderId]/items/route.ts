import { ApiProblem, apiError, optionalText, readJsonObject, requiredInteger, withRequestTenant } from "@/lib/tenant-api";
import { centsAsDecimal, loadMenuSnapshot, moneyCents, parseOrderLines, requireOrderRole } from "@/lib/restaurant-order-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!uuidPattern.test(orderId)) throw new ApiProblem(400, "The order reference is invalid.");
    const lines = parseOrderLines((await readJsonObject(request)).items);

    return await withRequestTenant(async (client, tenant) => {
      requireOrderRole(tenant);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before changing a table order.");
      const order = await client.query<{ id: string; status: string; subtotal: string }>(
        `SELECT id, status, subtotal::text AS subtotal
           FROM erp.restaurant_orders
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3
          FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      const existing = order.rows[0];
      if (!existing) throw new ApiProblem(404, "The table order was not found.");
      if (["paid", "voided", "bill_requested"].includes(existing.status)) throw new ApiProblem(409, "This order is closed to new items.");

      const menu = await loadMenuSnapshot(client, tenant, lines);
      const addedCents = lines.reduce((sum, line) => sum + moneyCents(menu.get(line.catalogItemId)!.unit_price) * line.quantity, 0);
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
      const subtotalCents = moneyCents(existing.subtotal) + addedCents;
      await client.query(
        `UPDATE erp.restaurant_orders SET status = 'draft', subtotal = $1, total = $1, tax_total = NULL
          WHERE organization_id = $2 AND branch_id = $3 AND id = $4`,
        [centsAsDecimal(subtotalCents), tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'items_added','restaurant_order',$4,jsonb_build_object('item_count',$5::integer))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, orderId, lines.reduce((sum, line) => sum + line.quantity, 0)],
      );
      return Response.json({ orderId, addedItemCount: lines.reduce((sum, line) => sum + line.quantity, 0), tax: "unconfigured" });
    });
  } catch (error) {
    return apiError(error, "Items could not be added to the order.");
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!uuidPattern.test(orderId)) throw new ApiProblem(400, "The order reference is invalid.");
    const body = await readJsonObject(request);
    const hasGuestCount = Object.hasOwn(body, "guestCount");
    const hasKitchenNote = Object.hasOwn(body, "kitchenNote");
    const guestCount = hasGuestCount ? requiredInteger(body.guestCount, 1, 99) : undefined;
    const kitchenNote = hasKitchenNote ? optionalText(body.kitchenNote, 1000) : undefined;
    const lineNotes = body.lineNotes;
    if (lineNotes !== undefined && (!Array.isArray(lineNotes) || lineNotes.length > 40)) throw new ApiProblem(400, "The order notes are invalid.");
    const parsedLineNotes = (lineNotes as unknown[] | undefined)?.map((raw) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ApiProblem(400, "An order line note is invalid.");
      const line = raw as Record<string, unknown>;
      if (typeof line.id !== "string" || !uuidPattern.test(line.id)) throw new ApiProblem(400, "An order line reference is invalid.");
      return { id: line.id, note: optionalText(line.note, 500) };
    }) ?? [];
    if (!hasGuestCount && !hasKitchenNote && !parsedLineNotes.length) throw new ApiProblem(400, "There are no order details to update.");

    return await withRequestTenant(async (client, tenant) => {
      requireOrderRole(tenant);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before changing a table order.");
      const order = await client.query<{ status: string }>(
        `SELECT status FROM erp.restaurant_orders
          WHERE organization_id = $1 AND branch_id = $2 AND id = $3
          FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, orderId],
      );
      const current = order.rows[0];
      if (!current) throw new ApiProblem(404, "The table order was not found.");
      if (["paid", "voided", "bill_requested"].includes(current.status)) throw new ApiProblem(409, "This order is closed to changes.");
      if (hasGuestCount || hasKitchenNote) {
        await client.query(
          `UPDATE erp.restaurant_orders
              SET guest_count = COALESCE($1, guest_count), kitchen_note = CASE WHEN $2 THEN $3 ELSE kitchen_note END
            WHERE organization_id = $4 AND branch_id = $5 AND id = $6`,
          [guestCount ?? null, hasKitchenNote, kitchenNote ?? null, tenant.identity.organizationId, tenant.identity.branchId, orderId],
        );
      }
      for (const line of parsedLineNotes) {
        const updated = await client.query(
          `UPDATE erp.restaurant_order_lines SET line_note = $1
            WHERE organization_id = $2 AND branch_id = $3 AND order_id = $4 AND id = $5`,
          [line.note, tenant.identity.organizationId, tenant.identity.branchId, orderId, line.id],
        );
        if (!updated.rowCount) throw new ApiProblem(404, "An order line was not found.");
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id)
         VALUES ($1,$2,$3,'details_updated','restaurant_order',$4)`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, orderId],
      );
      return Response.json({ orderId, updated: true });
    });
  } catch (error) {
    return apiError(error, "Order details could not be updated.");
  }
}
