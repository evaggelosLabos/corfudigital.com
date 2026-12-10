import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const movementTypes = new Set(["receipt", "sale", "waste", "transfer_in", "transfer_out", "adjustment", "return"]);
const money = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000000 && Math.round(value * 100) === value * 100;
const positiveQuantity = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 10000000 && Math.round(value * 1000) === value * 1000;
const positiveTypes = new Set(["receipt", "transfer_in", "return"]);
const negativeTypes = new Set(["sale", "waste", "transfer_out"]);

export async function POST(request: Request, context: { params: Promise<{ itemId: string }> }) {
  try {
    const { itemId } = await context.params;
    if (!uuidPattern.test(itemId)) throw new ApiProblem(400, "The inventory item reference is invalid.");
    const body = await readJsonObject(request);
    if (typeof body.movementType !== "string" || !movementTypes.has(body.movementType)) throw new ApiProblem(400, "Choose a valid stock movement type.");
    const quantity = body.quantity;
    if (typeof quantity !== "number" || !positiveQuantity(quantity)) throw new ApiProblem(400, "Enter a positive quantity with up to three decimals.");
    if (body.movementType === "adjustment" && body.direction !== "increase" && body.direction !== "decrease") throw new ApiProblem(400, "Choose whether the stock count increases or decreases.");
    const movementType = body.movementType;
    const delta = positiveTypes.has(movementType) ? quantity : negativeTypes.has(movementType) ? -quantity : body.direction === "increase" ? quantity : -quantity;
    const unitCost = body.unitCost ?? null;
    if (unitCost !== null && (typeof unitCost !== "number" || !money(unitCost))) throw new ApiProblem(400, "Enter a valid unit cost.");
    const note = optionalText(body.note, 500);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "finance", "staff", "cashier"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before recording a stock movement.");
      const item = await client.query<{ unit_of_measure: string }>(
        `SELECT unit_of_measure FROM erp.catalog_items
          WHERE organization_id = $1 AND id = $2 AND item_type IN ('product','ingredient')
            AND is_stock_tracked AND is_available AND (branch_id IS NULL OR branch_id = $3)
          FOR UPDATE`,
        [tenant.identity.organizationId, itemId, tenant.identity.branchId],
      );
      if (!item.rows[0]) throw new ApiProblem(404, "The inventory item was not found.");
      const balance = await client.query<{ on_hand: string }>(
        `SELECT COALESCE(SUM(quantity_delta),0)::text AS on_hand
           FROM erp.stock_movements WHERE organization_id = $1 AND branch_id = $2 AND catalog_item_id = $3`,
        [tenant.identity.organizationId, tenant.identity.branchId, itemId],
      );
      const onHand = Number(balance.rows[0]?.on_hand ?? 0);
      const nextOnHand = Math.round((onHand + delta) * 1000) / 1000;
      if (nextOnHand < 0) throw new ApiProblem(409, `Not enough stock. Current on hand: ${onHand}.`);
      const movementId = randomUUID();
      await client.query(
        `INSERT INTO erp.stock_movements (organization_id, id, branch_id, catalog_item_id, movement_type, quantity_delta, unit_of_measure, unit_cost, source_type, note, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'manual',$9,$10)`,
        [tenant.identity.organizationId, movementId, tenant.identity.branchId, itemId, movementType, delta.toFixed(3), item.rows[0].unit_of_measure, unitCost === null ? null : unitCost.toFixed(2), note, tenant.identity.userId],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'stock_movement_recorded','stock_movement',$4,jsonb_build_object('movement_type',$5::text,'quantity_delta',$6::numeric,'on_hand_after',$7::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, movementId, movementType, delta, nextOnHand],
      );
      return Response.json({ movementId, itemId, movementType, quantityDelta: delta, onHand: nextOnHand }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The stock movement could not be recorded.");
  }
}
