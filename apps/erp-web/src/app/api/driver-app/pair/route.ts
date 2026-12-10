import { randomBytes } from "node:crypto";
import { getErpPool, isErpDatabaseConfigured } from "@repo/erp-db";
import { ApiProblem, apiError, readJsonObject, requiredText } from "@/lib/tenant-api";
import { sha256 } from "@/lib/driver-app-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!isErpDatabaseConfigured()) throw new ApiProblem(503, "The shared ERP database is not configured.");
    const body = await readJsonObject(request);
    const code = requiredText(body.code, 32).replace(/[\s-]/g, "").toUpperCase();
    if (!/^[0-9A-F]{18}$/.test(code)) throw new ApiProblem(400, "Enter the 18-character pairing code shown in Fleet & crew.");
    const codeHash = sha256(code);
    const token = randomBytes(32).toString("base64url");
    const tokenHash = sha256(token);
    const client = await getErpPool().connect();
    let profile: { driver_name: string; registration: string; make: string | null; model: string | null } | undefined;
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.driver_pairing_hash', $1, true)", [codeHash]);
      const redeemed = await client.query<{
        id: string; organization_id: string; branch_id: string; issued_by_user_id: string; driver_id: string; vehicle_id: string;
      }>(
        `UPDATE erp.driver_app_pairings
            SET redeemed_at = now(), device_token_hash = $2, token_expires_at = now() + interval '90 days'
          WHERE pairing_code_hash = $1 AND redeemed_at IS NULL AND pairing_expires_at > now() AND revoked_at IS NULL
          RETURNING id, organization_id, branch_id, issued_by_user_id, driver_id, vehicle_id`,
        [codeHash, tokenHash],
      );
      const pairing = redeemed.rows[0];
      if (!pairing) throw new ApiProblem(401, "This pairing code is invalid, expired or already used. Ask your manager for a new code.");
      await client.query(
        `SELECT set_config('app.organization_id',$1,true),set_config('app.branch_id',$2,true),set_config('app.user_id',$3,true),set_config('app.role','dispatcher',true)`,
        [pairing.organization_id, pairing.branch_id, pairing.issued_by_user_id],
      );
      const details = await client.query<{ driver_name: string; registration: string; make: string | null; model: string | null }>(
        `SELECT s.display_name AS driver_name, v.registration, v.make, v.model
           FROM erp.staff_profiles s JOIN erp.vehicles v
             ON v.organization_id=s.organization_id AND v.branch_id=s.branch_id
          WHERE s.organization_id=$1 AND s.branch_id=$2 AND s.id=$3 AND v.id=$4`,
        [pairing.organization_id, pairing.branch_id, pairing.driver_id, pairing.vehicle_id],
      );
      profile = details.rows[0];
      await client.query("COMMIT");
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* retain the original error */ }
      throw error;
    } finally {
      client.release();
    }
    return Response.json({ token, expiresInDays: 90, driverName: profile?.driver_name ?? "Driver", vehicle: [profile?.make, profile?.model, profile?.registration].filter(Boolean).join(" ") });
  } catch (error) {
    return apiError(error, "The driver app could not be paired.");
  }
}
