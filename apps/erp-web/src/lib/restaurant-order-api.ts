import { randomBytes, randomUUID } from "node:crypto";
import { ApiProblem, optionalText, requiredInteger, requireRole } from "@/lib/tenant-api";
import type { AuthorizedTenant, TenantSqlClient } from "@repo/erp-db";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const orderRoles = ["owner", "admin", "manager", "waiter", "cashier", "staff"] as const;

export type RequestedOrderLine = { catalogItemId: string; quantity: number; note: string | null };
export type MenuSnapshot = { id: string; name: string; kitchen_station: "kitchen" | "bar"; unit_price: string };

export function requireOrderRole(tenant: AuthorizedTenant) {
  requireRole(tenant, orderRoles);
}

export function parseOrderLines(value: unknown): RequestedOrderLine[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 40) throw new ApiProblem(400, "Add between 1 and 40 menu items.");
  return value.map((raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ApiProblem(400, "An order line is invalid.");
    const line = raw as Record<string, unknown>;
    if (typeof line.catalogItemId !== "string" || !uuidPattern.test(line.catalogItemId)) throw new ApiProblem(400, "A menu item is invalid.");
    const quantity = requiredInteger(line.quantity, 1, 99);
    const note = optionalText(line.note, 500);
    return { catalogItemId: line.catalogItemId, quantity, note };
  });
}

export async function loadMenuSnapshot(
  client: TenantSqlClient,
  tenant: AuthorizedTenant,
  lines: RequestedOrderLine[],
): Promise<Map<string, MenuSnapshot>> {
  const { rows } = await client.query<MenuSnapshot>(
    `SELECT id, name, kitchen_station, unit_price::text AS unit_price
       FROM erp.catalog_items
      WHERE organization_id = $1
        AND item_type = 'menu_item'
        AND is_available = true
        AND (branch_id IS NULL OR branch_id = $2)
        AND id = ANY($3::uuid[])`,
    [tenant.identity.organizationId, tenant.identity.branchId, [...new Set(lines.map((line) => line.catalogItemId))]],
  );
  const menu = new Map(rows.map((item) => [item.id, item]));
  if (menu.size !== new Set(lines.map((line) => line.catalogItemId)).size) {
    throw new ApiProblem(400, "One or more selected menu items are unavailable at this branch.");
  }
  return menu;
}

export function moneyCents(value: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new ApiProblem(500, "A menu item has an invalid price configuration.");
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function centsAsDecimal(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`;
}

export function newOrderNumber(): string {
  const day = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `POS-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export function newRestaurantOrderId(): string {
  return randomUUID();
}
