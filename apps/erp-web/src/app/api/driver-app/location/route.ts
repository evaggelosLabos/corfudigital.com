import { getTenantSqlPool, isErpDatabaseConfigured, withTenantTransaction } from "@repo/erp-db";
import { ApiProblem, apiError, readJsonObject } from "@/lib/tenant-api";
import { resolveDriverDevice } from "@/lib/driver-app-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!isErpDatabaseConfigured()) throw new ApiProblem(503, "The shared ERP database is not configured.");
    const device = await resolveDriverDevice(request);
    if (!device) throw new ApiProblem(401, "The driver app session has expired. Pair the app again.");
    const body = await readJsonObject(request);
    const latitude = body.latitude;
    const longitude = body.longitude;
    const accuracy = body.accuracyM ?? null;
    const speed = body.speedMps ?? null;
    const heading = body.headingDeg ?? null;
    const recordedAt = typeof body.recordedAt === "string" ? new Date(body.recordedAt) : new Date(Number.NaN);
    if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new ApiProblem(400, "Latitude is invalid.");
    if (typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new ApiProblem(400, "Longitude is invalid.");
    if (accuracy !== null && (typeof accuracy !== "number" || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 10000)) throw new ApiProblem(400, "Location accuracy is invalid.");
    if (speed !== null && (typeof speed !== "number" || !Number.isFinite(speed) || speed < 0 || speed > 150)) throw new ApiProblem(400, "Vehicle speed is invalid.");
    if (heading !== null && (typeof heading !== "number" || !Number.isFinite(heading) || heading < 0 || heading > 360)) throw new ApiProblem(400, "Vehicle heading is invalid.");
    if (!Number.isFinite(recordedAt.getTime()) || recordedAt.getTime() > Date.now() + 5 * 60_000 || recordedAt.getTime() < Date.now() - 24 * 60 * 60_000) throw new ApiProblem(400, "Location timestamp is invalid or too old.");

    return await withTenantTransaction(getTenantSqlPool(), device.identity, async (client) => {
      const active = await client.query(
        `SELECT 1 FROM erp.driver_app_pairings p
          JOIN erp.staff_profiles s ON s.organization_id=p.organization_id AND s.branch_id=p.branch_id AND s.id=p.driver_id
          JOIN erp.vehicles v ON v.organization_id=p.organization_id AND v.branch_id=p.branch_id AND v.id=p.vehicle_id
         WHERE p.organization_id=$1 AND p.branch_id=$2 AND p.id=$3 AND p.revoked_at IS NULL
           AND p.token_expires_at > now() AND s.is_active=true AND v.status IN ('available','in_service')`,
        [device.identity.organizationId, device.branchId, device.pairingId],
      );
      if (!active.rowCount) throw new ApiProblem(401, "This driver or vehicle is no longer active. Ask a manager to pair the app again.");
      await client.query(
        `INSERT INTO erp.vehicle_locations
          (organization_id,branch_id,vehicle_id,driver_id,pairing_id,latitude,longitude,accuracy_m,speed_mps,heading_deg,recorded_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (organization_id,branch_id,vehicle_id) DO UPDATE SET
           driver_id=EXCLUDED.driver_id,pairing_id=EXCLUDED.pairing_id,
           latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,accuracy_m=EXCLUDED.accuracy_m,
           speed_mps=EXCLUDED.speed_mps,heading_deg=EXCLUDED.heading_deg,
           recorded_at=EXCLUDED.recorded_at,received_at=now()`,
        [device.identity.organizationId, device.branchId, device.vehicleId, device.driverId, device.pairingId, latitude, longitude, accuracy, speed, heading, recordedAt.toISOString()],
      );
      await client.query(
        `UPDATE erp.driver_app_pairings SET last_seen_at=now()
          WHERE organization_id=$1 AND branch_id=$2 AND id=$3 AND revoked_at IS NULL`,
        [device.identity.organizationId, device.branchId, device.pairingId],
      );
      return Response.json({ accepted: true, receivedAt: new Date().toISOString() });
    });
  } catch (error) {
    return apiError(error, "The vehicle location could not be saved.");
  }
}
