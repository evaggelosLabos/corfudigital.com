import { randomBytes, randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const readRoles = ["owner", "admin", "manager", "finance", "staff"] as const;
const writeRoles = ["owner", "admin", "manager", "staff"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validDate = (value: unknown, label: string) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ApiProblem(400, `${label} must be a valid calendar date.`);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new ApiProblem(400, `${label} must be a valid calendar date.`);
  return value;
};

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, readRoles);
      const branchId = tenant.identity.branchId;
      if (!branchId) throw new ApiProblem(400, "Choose a branch to view purchasing.");
      const [orders, suppliers, items] = await Promise.all([
        client.query(
          `SELECT po.id, po.order_number, po.status, po.order_date, po.expected_date, po.currency, po.net_total::text AS net_total,
                  po.notes, po.created_at, supplier.display_name AS supplier_name,
                  COALESCE(lines.items, '[]'::jsonb) AS lines
             FROM erp.purchase_orders po
             JOIN erp.suppliers supplier ON supplier.organization_id = po.organization_id AND supplier.id = po.supplier_id
             LEFT JOIN LATERAL (
               SELECT jsonb_agg(jsonb_build_object(
                 'id', line.id, 'catalog_item_id', line.catalog_item_id, 'item_name', line.item_name,
                 'sku', line.sku, 'unit_of_measure', line.unit_of_measure, 'quantity_ordered', line.quantity_ordered::text,
                 'quantity_received', line.quantity_received::text, 'unit_cost', line.unit_cost::text, 'line_total', line.line_total::text
               ) ORDER BY line.created_at, line.id) AS items
                 FROM erp.purchase_order_lines line
                WHERE line.organization_id = po.organization_id AND line.branch_id = po.branch_id AND line.purchase_order_id = po.id
             ) lines ON true
            WHERE po.branch_id = $1 ORDER BY po.order_date DESC, po.created_at DESC LIMIT 300`,
          [branchId],
        ),
        client.query(
          `SELECT id, display_name, tax_identifier FROM erp.suppliers
            WHERE NOT is_archived AND (branch_id IS NULL OR branch_id = $1) ORDER BY display_name LIMIT 500`,
          [branchId],
        ),
        client.query(
          `SELECT item.id, item.sku, item.name, item.unit_of_measure, item.category,
                  recent.last_unit_cost
             FROM erp.catalog_items item LEFT JOIN LATERAL (
               SELECT movement.unit_cost::text AS last_unit_cost
                 FROM erp.stock_movements movement
                WHERE movement.organization_id = item.organization_id AND movement.branch_id = $1
                  AND movement.catalog_item_id = item.id AND movement.unit_cost IS NOT NULL
                ORDER BY movement.occurred_at DESC LIMIT 1
             ) recent ON true
            WHERE item.item_type IN ('product','ingredient') AND item.is_stock_tracked AND item.is_available
              AND (item.branch_id IS NULL OR item.branch_id = $1)
            ORDER BY item.category NULLS LAST, item.name LIMIT 1000`,
          [branchId],
        ),
      ]);
      return Response.json({ orders: orders.rows, suppliers: suppliers.rows, items: items.rows });
    });
  } catch (error) {
    return apiError(error, "Purchasing records could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const supplierId = requiredText(body.supplierId, 36);
    if (!uuidPattern.test(supplierId)) throw new ApiProblem(400, "Choose a valid supplier.");
    const orderDate = validDate(body.orderDate, "Order date");
    const expectedDate = body.expectedDate ? validDate(body.expectedDate, "Expected date") : null;
    if (expectedDate && expectedDate < orderDate) throw new ApiProblem(400, "Expected date must be on or after the order date.");
    if (!Array.isArray(body.lines) || body.lines.length === 0 || body.lines.length > 100) throw new ApiProblem(400, "Add between 1 and 100 purchase lines.");
    const parsedLines = body.lines.map((value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiProblem(400, "A purchase line is invalid.");
      const line = value as Record<string, unknown>;
      const itemId = requiredText(line.itemId, 36);
      if (!uuidPattern.test(itemId)) throw new ApiProblem(400, "Choose a valid inventory item for each line.");
      const quantity = line.quantity;
      const unitCost = line.unitCost;
      if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 10000000 || Math.round(quantity * 1000) !== quantity * 1000) throw new ApiProblem(400, "Quantities must be positive with up to three decimals.");
      if (typeof unitCost !== "number" || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 10000000 || Math.round(unitCost * 10000) !== unitCost * 10000) throw new ApiProblem(400, "Unit costs must be non-negative with up to four decimals.");
      if (quantity * unitCost > 9999999999.99) throw new ApiProblem(400, "A purchase line total is too large.");
      return { itemId, quantity, unitCost };
    });
    if (new Set(parsedLines.map((line) => line.itemId)).size !== parsedLines.length) throw new ApiProblem(400, "Each inventory item can appear only once in an order.");
    const notes = optionalText(body.notes, 4000);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, writeRoles);
      const branchId = tenant.identity.branchId;
      if (!branchId) throw new ApiProblem(400, "Choose a branch before creating a purchase order.");
      const supplier = await client.query(
        `SELECT id FROM erp.suppliers WHERE organization_id = $1 AND id = $2 AND NOT is_archived AND (branch_id IS NULL OR branch_id = $3)`,
        [tenant.identity.organizationId, supplierId, branchId],
      );
      if (!supplier.rowCount) throw new ApiProblem(400, "The selected supplier is not available in this branch.");
      const itemIds = parsedLines.map((line) => line.itemId);
      const catalog = await client.query(
        `SELECT id, sku, name, unit_of_measure FROM erp.catalog_items
          WHERE organization_id = $1 AND id = ANY($2::uuid[]) AND item_type IN ('product','ingredient')
            AND is_stock_tracked AND is_available AND (branch_id IS NULL OR branch_id = $3)`,
        [tenant.identity.organizationId, itemIds, branchId],
      );
      const catalogById = new Map(catalog.rows.map((row) => [String(row.id), row as { id: string; sku: string | null; name: string; unit_of_measure: string }]));
      if (catalogById.size !== parsedLines.length) throw new ApiProblem(400, "One or more inventory items are not available in this branch.");
      const id = randomUUID();
      const orderNumber = `PO-${orderDate.replaceAll("-", "")}-${randomBytes(2).toString("hex").toUpperCase()}`;
      const total = parsedLines.reduce((sum, line) => sum + line.quantity * line.unitCost, 0);
      if (total > 9999999999.99) throw new ApiProblem(400, "The purchase order total is too large.");
      await client.query(
        `INSERT INTO erp.purchase_orders (organization_id, id, branch_id, supplier_id, order_number, order_date, expected_date, net_total, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [tenant.identity.organizationId, id, branchId, supplierId, orderNumber, orderDate, expectedDate, total.toFixed(2), notes, tenant.identity.userId],
      );
      for (const line of parsedLines) {
        const item = catalogById.get(line.itemId)!;
        await client.query(
          `INSERT INTO erp.purchase_order_lines
             (organization_id, branch_id, purchase_order_id, catalog_item_id, item_name, sku, unit_of_measure, quantity_ordered, unit_cost, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [tenant.identity.organizationId, branchId, id, item.id, item.name, item.sku, item.unit_of_measure, line.quantity.toFixed(3), line.unitCost.toFixed(4), (line.quantity * line.unitCost).toFixed(2)],
        );
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'purchase_order_created','purchase_order',$4,jsonb_build_object('order_number',$5::text,'line_count',$6::int,'net_total',$7::numeric))`,
        [tenant.identity.organizationId, branchId, tenant.identity.userId, id, orderNumber, parsedLines.length, total.toFixed(2)],
      );
      return Response.json({ id, orderNumber, status: "draft", netTotal: total.toFixed(2) }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The purchase order could not be saved.");
  }
}
