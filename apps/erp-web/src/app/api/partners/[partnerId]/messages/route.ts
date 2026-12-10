import { ApiProblem, apiError, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, context: { params: Promise<{ partnerId: string }> }) {
  try {
    const { partnerId } = await context.params;
    if (!uuid.test(partnerId)) throw new ApiProblem(400, "The partner id is invalid.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view messages.");
      const result = await client.query(
        `SELECT id,sender,sender_label,body,created_at FROM erp.partner_messages
          WHERE contact_id=$1 AND branch_id=$2 ORDER BY created_at ASC LIMIT 300`,
        [partnerId,tenant.identity.branchId],
      );
      return Response.json({ messages: result.rows });
    });
  } catch (error) { return apiError(error, "Messages could not be loaded."); }
}

export async function POST(request: Request, context: { params: Promise<{ partnerId: string }> }) {
  try {
    const { partnerId } = await context.params;
    if (!uuid.test(partnerId)) throw new ApiProblem(400, "The partner id is invalid.");
    const body = await readJsonObject(request);
    const message = requiredText(body.message, 4000);
    if (message.length > 4000) throw new ApiProblem(400, "Messages can contain up to 4,000 characters.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before sending a message.");
      const result = await client.query<{ id: string }>(
        `INSERT INTO erp.partner_messages(organization_id,branch_id,contact_id,sender,sender_label,body)
         SELECT $1,$2,c.id,'owner',u.display_name,$4
           FROM erp.partner_contacts c JOIN erp.users u ON u.id=$3
          WHERE c.id=$5 AND c.organization_id=$1 AND c.branch_id=$2 AND c.is_active
         RETURNING id`,
        [tenant.identity.organizationId,tenant.identity.branchId,tenant.identity.userId,message,partnerId],
      );
      if (!result.rowCount) throw new ApiProblem(404, "This partner chat is inactive or was not found.");
      await client.query(`UPDATE erp.partner_contacts SET last_message_at=now() WHERE organization_id=$1 AND branch_id=$2 AND id=$3`, [tenant.identity.organizationId,tenant.identity.branchId,partnerId]);
      return Response.json({ sent: true }, { status: 201 });
    });
  } catch (error) { return apiError(error, "The message could not be sent."); }
}
