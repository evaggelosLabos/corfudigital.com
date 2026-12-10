import { createHash, randomBytes } from "node:crypto";
import { getTenantSqlPool } from "@repo/erp-db";
import { ApiProblem, apiError, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hash = (value: string) => {
  // Pairing codes are generated from 72 random bits and never stored in clear text.
  return createHash("sha256").update(value, "utf8").digest("hex");
};

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) return Response.json({ drivers: [], vehicles: [], devices: [] });
      const [drivers, vehicles, devices] = await Promise.all([
        client.query(`SELECT id,display_name FROM erp.staff_profiles WHERE branch_id=$1 AND job_category='driver' AND is_active=true ORDER BY display_name`, [tenant.identity.branchId]),
        client.query(`SELECT id,registration,make,model,passenger_capacity FROM erp.vehicles WHERE branch_id=$1 AND status IN ('available','in_service') ORDER BY registration`, [tenant.identity.branchId]),
        client.query(
          `SELECT p.id,p.driver_id,p.vehicle_id,s.display_name AS driver_name,v.registration,
                  p.redeemed_at,p.pairing_expires_at,p.token_expires_at,p.last_seen_at,p.revoked_at
             FROM erp.driver_app_pairings p
             JOIN erp.staff_profiles s ON s.id=p.driver_id AND s.branch_id=p.branch_id
             JOIN erp.vehicles v ON v.id=p.vehicle_id AND v.branch_id=p.branch_id
            WHERE p.branch_id=$1 ORDER BY p.created_at DESC LIMIT 50`,
          [tenant.identity.branchId],
        ),
      ]);
      return Response.json({ drivers: drivers.rows, vehicles: vehicles.rows, devices: devices.rows });
    });
  } catch (error) {
    return apiError(error, "Driver app devices could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const driverId = requiredText(body.driverId, 64);
    const vehicleId = requiredText(body.vehicleId, 64);
    if (!uuid.test(driverId) || !uuid.test(vehicleId)) throw new ApiProblem(400, "Choose an active driver and vehicle.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before pairing a driver app.");
      const [driver, vehicle] = await Promise.all([
        client.query(`SELECT id FROM erp.staff_profiles WHERE id=$1 AND branch_id=$2 AND job_category='driver' AND is_active=true`, [driverId, tenant.identity.branchId]),
        client.query(`SELECT id FROM erp.vehicles WHERE id=$1 AND branch_id=$2 AND status IN ('available','in_service')`, [vehicleId, tenant.identity.branchId]),
      ]);
      if (!driver.rowCount || !vehicle.rowCount) throw new ApiProblem(400, "The selected driver or vehicle is no longer available.");
      const code = randomBytes(9).toString("hex").toUpperCase().match(/.{1,6}/g)!.join("-");
      const codeHash = hash(code.replace(/-/g, ""));
      const result = await client.query<{ id: string; pairing_expires_at: string }>(
        `INSERT INTO erp.driver_app_pairings
          (organization_id,branch_id,driver_id,vehicle_id,issued_by_user_id,pairing_code_hash,pairing_expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,now()+interval '15 minutes')
         RETURNING id,pairing_expires_at`,
        [tenant.identity.organizationId, tenant.identity.branchId, driverId, vehicleId, tenant.identity.userId, codeHash],
      );
      return Response.json({ pairingId: result.rows[0]?.id, code, expiresAt: result.rows[0]?.pairing_expires_at }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The driver app pairing code could not be created.");
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    const pairingId = requiredText(body.pairingId, 64);
    if (!uuid.test(pairingId)) throw new ApiProblem(400, "The device id is invalid.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before revoking a driver app.");
      const result = await client.query(
        `UPDATE erp.driver_app_pairings SET revoked_at=now()
          WHERE id=$1 AND branch_id=$2 AND revoked_at IS NULL RETURNING id`,
        [pairingId, tenant.identity.branchId],
      );
      if (!result.rowCount) throw new ApiProblem(404, "This driver app access is already revoked or was not found.");
      return Response.json({ revoked: true });
    });
  } catch (error) {
    return apiError(error, "Driver app access could not be revoked.");
  }
}
