import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const inventoryRoles = ["owner", "admin", "manager", "finance", "staff", "cashier"] as const;
const money = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000000 && Math.round(value * 100) === value * 100;
const quantity = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000000 && Math.round(value * 1000) === value * 1000;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, inventoryRoles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view its inventory.");
      const { rows } = await client.query(
        `SELECT item.id, item.sku, item.name, item.item_type, item.category, item.unit_of_measure,
                item.unit_price::text AS unit_price, item.currency,
                COALESCE(balance.on_hand, 0)::text AS on_hand,
                balance.last_unit_cost::text AS last_unit_cost, balance.last_movement_at
           FROM erp.catalog_items item
           LEFT JOIN LATERAL (
             SELECT SUM(movement.quantity_delta) AS on_hand,
                    (array_agg(movement.unit_cost ORDER BY movement.occurred_at DESC) FILTER (WHERE movement.unit_cost IS NOT NULL))[1] AS last_unit_cost,
                    MAX(movement.occurred_at) AS last_movement_at
               FROM erp.stock_movements movement
              WHERE movement.organization_id = item.organization_id
                AND movement.branch_id = $1 AND movement.catalog_item_id = item.id
           ) balance ON true
          WHERE item.item_type IN ('product','ingredient') AND item.is_stock_tracked AND item.is_available
            AND (item.branch_id IS NULL OR item.branch_id = $1)
          ORDER BY item.category NULLS LAST, item.name`,
        [tenant.identity.branchId],
      );
      return Response.json({ items: rows });
    });
  } catch (error) {
    return apiError(error, "Inventory could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const name = requiredText(body.name, 160);
    if (body.itemType !== "product" && body.itemType !== "ingredient") throw new ApiProblem(400, "Choose a product or ingredient.");
    const itemType = body.itemType;
    const sku = optionalText(body.sku, 64);
    const category = optionalText(body.category, 80);
    const unitOfMeasure = requiredText(body.unitOfMeasure ?? "each", 24);
    const unitPrice = body.unitPrice ?? 0;
    const openingQuantity = body.openingQuantity ?? 0;
    const unitCost = body.unitCost ?? null;
    if (typeof unitPrice !== "number" || !money(unitPrice)) throw new ApiProblem(400, "Enter a valid selling price.");
    if (typeof openingQuantity !== "number" || !quantity(openingQuantity)) throw new ApiProblem(400, "Enter a valid opening quantity with up to three decimals.");
    if (unitCost !== null && (typeof unitCost !== "number" || !money(unitCost))) throw new ApiProblem(400, "Enter a valid unit cost.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, inventoryRoles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before adding inventory.");
      const itemId = randomUUID();
      let item;
      try {
        item = await client.query(
          `INSERT INTO erp.catalog_items
             (organization_id, id, branch_id, sku, name, item_type, category, unit_of_measure, unit_price, is_stock_tracked)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true)
           RETURNING id, sku, name, item_type, category, unit_of_measure, unit_price::text AS unit_price, currency`,
          [tenant.identity.organizationId, itemId, tenant.identity.branchId, sku, name, itemType, category, unitOfMeasure, unitPrice.toFixed(2)],
        );
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && String(error.code) === "23505") throw new ApiProblem(409, "That SKU is already in use.");
        throw error;
      }
      if (openingQuantity > 0) {
        await client.query(
          `INSERT INTO erp.stock_movements (organization_id, branch_id, catalog_item_id, movement_type, quantity_delta, unit_of_measure, unit_cost, note, recorded_by)
           VALUES ($1,$2,$3,'receipt',$4,$5,$6,'Opening stock',$7)`,
          [tenant.identity.organizationId, tenant.identity.branchId, itemId, openingQuantity.toFixed(3), unitOfMeasure, unitCost === null ? null : unitCost.toFixed(2), tenant.identity.userId],
        );
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'inventory_item_created','catalog_item',$4,jsonb_build_object('name',$5::text,'item_type',$6::text,'opening_quantity',$7::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, itemId, name, itemType, openingQuantity],
      );
      return Response.json({ item: { ...item.rows[0], on_hand: openingQuantity.toFixed(3), last_unit_cost: unitCost, last_movement_at: openingQuantity > 0 ? new Date().toISOString() : null } }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The inventory item could not be created.");
  }
}
