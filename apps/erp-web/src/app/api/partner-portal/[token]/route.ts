import { ApiProblem, apiError, readJsonObject, requiredText } from "@/lib/tenant-api";
import { withPartnerPortal } from "@/lib/partner-chat-portal";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    return await withPartnerPortal(token, async (client) => {
      const contact = await client.query<{ id: string; organization_name: string; contact_name: string }>(
        `SELECT id,organization_name,contact_name FROM erp.partner_contacts WHERE is_active LIMIT 1`,
      );
      const item = contact.rows[0];
      if (!item) throw new ApiProblem(404, "This private chat link is invalid or inactive.");
      const messages = await client.query(
        `SELECT sender,sender_label,body,created_at FROM erp.partner_messages
          WHERE contact_id=$1 ORDER BY created_at ASC LIMIT 300`,[item.id],
      );
      return Response.json({ partner: { organizationName: item.organization_name, contactName: item.contact_name }, messages: messages.rows }, { headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
    });
  } catch (error) { return apiError(error, "This private chat link is invalid or inactive."); }
}

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const body = await readJsonObject(request);
    const message = requiredText(body.message, 4000);
    if (message.length > 4000) throw new ApiProblem(400, "Messages can contain up to 4,000 characters.");
    return await withPartnerPortal(token, async (client) => {
      const recent = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM erp.partner_messages
          WHERE sender='partner' AND created_at > now()-interval '1 minute'`,
      );
      if ((recent.rows[0]?.count ?? 0) >= 12) throw new ApiProblem(429, "Έχετε στείλει αρκετά μηνύματα. Δοκιμάστε ξανά σε λίγο.");
      const inserted = await client.query<{ contact_id: string; organization_id: string; branch_id: string }>(
        `INSERT INTO erp.partner_messages(organization_id,branch_id,contact_id,sender,sender_label,body)
         SELECT organization_id,branch_id,id,'partner',contact_name,$1 FROM erp.partner_contacts
          WHERE is_active RETURNING contact_id,organization_id,branch_id`,
        [message],
      );
      // The portal token is a capability: RLS only permits its active contact row.
      if (!inserted.rowCount) throw new ApiProblem(404, "This private chat link is invalid or inactive.");
      const item=inserted.rows[0]!;
      await client.query(`UPDATE erp.partner_contacts SET last_message_at=now() WHERE organization_id=$1 AND branch_id=$2 AND id=$3`, [item.organization_id,item.branch_id,item.contact_id]);
      return Response.json({ sent: true }, { status: 201, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
    });
  } catch (error) { return apiError(error, "The message could not be sent."); }
}
