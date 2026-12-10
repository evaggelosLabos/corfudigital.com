import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "cook", "bar_staff", "staff"]);
      const { rows } = await client.query(
        `SELECT i.id, i.name, i.category, i.unit_price::text AS unit_price, i.currency, i.kitchen_station, i.unit_of_measure,
                EXISTS (SELECT 1 FROM erp.restaurant_menu_images image
                         WHERE image.organization_id = i.organization_id AND image.catalog_item_id = i.id) AS has_image
           FROM erp.catalog_items i
          WHERE i.item_type = 'menu_item'
            AND i.is_available = true
            AND (i.branch_id IS NULL OR i.branch_id = $1)
          ORDER BY i.category, i.name`,
        [tenant.identity.branchId],
      );
      return Response.json({ items: rows.map((item) => ({ ...item, imageUrl: item.has_image ? `/api/restaurant/menu/${item.id}/image` : null })) });
    });
  } catch (error) {
    return apiError(error, "The restaurant menu could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const name = requiredText(body.name, 160);
    const category = requiredText(body.category, 80);
    const kitchenStation = body.kitchenStation;
    if (kitchenStation !== "kitchen" && kitchenStation !== "bar") throw new ApiProblem(400, "Choose a kitchen or bar station.");
    const unitPrice = body.unitPrice;
    if (typeof unitPrice !== "number" || !Number.isFinite(unitPrice) || unitPrice < 0 || Math.round(unitPrice * 100) !== unitPrice * 100) throw new ApiProblem(400, "Enter a valid menu price.");
    const unitOfMeasure = optionalText(body.unitOfMeasure, 24) ?? "portion";
    const sku = optionalText(body.sku, 64);
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "cook", "bar_staff"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before adding a menu item.");
      const { rows } = await client.query(
        `INSERT INTO erp.catalog_items
           (organization_id, branch_id, sku, name, item_type, category, unit_of_measure, unit_price, kitchen_station)
         VALUES ($1,$2,$3,$4,'menu_item',$5,$6,$7,$8)
         RETURNING id, name, category, unit_price::text AS unit_price, currency, kitchen_station, unit_of_measure`,
        [tenant.identity.organizationId, tenant.identity.branchId, sku, name, category, unitOfMeasure, unitPrice.toFixed(2), kitchenStation],
      );
      return Response.json({ item: { ...rows[0], has_image: false } }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The menu item could not be created.");
  }
}
