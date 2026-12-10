import { apiError, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) return Response.json({ drivers: [], vehicles: [] });
      const [drivers, vehicles] = await Promise.all([
        client.query(
          `SELECT id, display_name FROM erp.staff_profiles
            WHERE branch_id = $1 AND job_category = 'driver' AND is_active = true
            ORDER BY display_name`,
          [tenant.identity.branchId],
        ),
        client.query(
          `SELECT id, registration, make, model, passenger_capacity FROM erp.vehicles
            WHERE branch_id = $1 AND status IN ('available','in_service')
            ORDER BY registration`,
          [tenant.identity.branchId],
        ),
      ]);
      return Response.json({ drivers: drivers.rows, vehicles: vehicles.rows });
    });
  } catch (error) {
    return apiError(error, "Transfer resources could not be loaded.");
  }
}
