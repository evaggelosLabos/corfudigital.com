import { ApiProblem, apiError, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view its vehicle locations.");
      const locations = await client.query(
        `SELECT v.id AS vehicle_id,v.registration,v.make,v.model,v.status AS vehicle_status,
                s.display_name AS driver_name,p.id AS pairing_id,p.last_seen_at,p.token_expires_at,p.revoked_at,
                l.latitude,l.longitude,l.accuracy_m,l.speed_mps,l.heading_deg,l.recorded_at
           FROM erp.vehicles v
           LEFT JOIN LATERAL (
             SELECT pair.id,pair.driver_id,pair.last_seen_at,pair.token_expires_at,pair.revoked_at
               FROM erp.driver_app_pairings pair
              WHERE pair.organization_id=v.organization_id AND pair.branch_id=v.branch_id AND pair.vehicle_id=v.id
              ORDER BY pair.created_at DESC LIMIT 1
           ) p ON true
           LEFT JOIN erp.staff_profiles s ON s.id=p.driver_id AND s.branch_id=v.branch_id
           LEFT JOIN LATERAL (
             SELECT loc.latitude,loc.longitude,loc.accuracy_m,loc.speed_mps,loc.heading_deg,loc.recorded_at
               FROM erp.vehicle_locations loc
              WHERE loc.organization_id=v.organization_id AND loc.branch_id=v.branch_id AND loc.vehicle_id=v.id
              ORDER BY loc.recorded_at DESC LIMIT 1
           ) l ON true
          WHERE v.branch_id=$1 AND v.status <> 'inactive'
          ORDER BY v.registration`,
        [tenant.identity.branchId],
      );
      return Response.json({ vehicles: locations.rows, fetchedAt: new Date().toISOString() });
    });
  } catch (error) {
    return apiError(error, "Vehicle locations could not be loaded.");
  }
}
