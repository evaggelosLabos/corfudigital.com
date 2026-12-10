import { createHash } from "node:crypto";
import { getErpPool } from "@repo/erp-db";
import type { TenantIdentity } from "@repo/erp-db";

export type DriverDevice = {
  pairingId: string;
  identity: TenantIdentity;
  driverId: string;
  vehicleId: string;
  branchId: string;
};

export function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export async function resolveDriverDevice(request: Request): Promise<DriverDevice | null> {
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{40,60})$/.exec(authorization);
  if (!match) return null;

  const client = await getErpPool().connect();
  try {
    await client.query("BEGIN");
    const tokenHash = sha256(match[1]);
    await client.query("SELECT set_config('app.driver_token_hash', $1, true)", [tokenHash]);
    const result = await client.query<{
      id: string;
      organization_id: string;
      branch_id: string;
      issued_by_user_id: string;
      driver_id: string;
      vehicle_id: string;
    }>(
      `SELECT id, organization_id, branch_id, issued_by_user_id, driver_id, vehicle_id
         FROM erp.driver_app_pairings
        WHERE device_token_hash = $1 AND revoked_at IS NULL AND token_expires_at > now()
        LIMIT 1`,
      [tokenHash],
    );
    await client.query("COMMIT");
    const pairing = result.rows[0];
    if (!pairing) return null;
    return {
      pairingId: pairing.id,
      branchId: pairing.branch_id,
      driverId: pairing.driver_id,
      vehicleId: pairing.vehicle_id,
      identity: {
        userId: pairing.issued_by_user_id,
        organizationId: pairing.organization_id,
        branchId: pairing.branch_id,
      },
    };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* retain the original error */ }
    throw error;
  } finally {
    client.release();
  }
}
