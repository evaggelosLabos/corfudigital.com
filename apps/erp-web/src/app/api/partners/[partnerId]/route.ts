import { randomBytes } from "node:crypto";
import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";
import { partnerPortalUrl, partnerTokenHash } from "@/lib/partner-chat-portal";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ partnerId: string }> }) {
  try {
    const { partnerId } = await context.params;
    if (!uuid.test(partnerId)) throw new ApiProblem(400, "The partner id is invalid.");
    const body = await readJsonObject(request);
    if (typeof body.isActive !== "boolean") throw new ApiProblem(400, "Choose whether this partner chat is active.");
    const token = body.rotateInvite === true ? randomBytes(32).toString("base64url") : null;
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to update a partner chat.");
      const result = await client.query(
        `UPDATE erp.partner_contacts SET is_active=$4,portal_token_hash=COALESCE($5,portal_token_hash),updated_at=now()
          WHERE organization_id=$1 AND branch_id=$2 AND id=$3 RETURNING id`,
        [tenant.identity.organizationId,tenant.identity.branchId,partnerId,body.isActive,token ? partnerTokenHash(token) : null],
      );
      if (!result.rowCount) throw new ApiProblem(404, "This partner chat was not found.");
      return Response.json({ isActive: body.isActive, ...(token ? { portalUrl: partnerPortalUrl(request, token) } : {}) });
    });
  } catch (error) { return apiError(error, "The partner chat could not be updated."); }
}
