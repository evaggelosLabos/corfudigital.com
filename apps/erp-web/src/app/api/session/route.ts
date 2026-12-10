import { withRequestTenant } from "@/lib/tenant-api";
import { apiError } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (_client, tenant) => Response.json({
      userId: tenant.identity.userId,
      organizationId: tenant.identity.organizationId,
      branchId: tenant.identity.branchId,
      role: tenant.role,
    }));
  } catch (error) {
    return apiError(error, "The workspace session could not be loaded.");
  }
}
