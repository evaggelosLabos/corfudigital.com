import { randomBytes } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";
import { partnerPortalUrl, partnerTokenHash } from "@/lib/partner-chat-portal";

export const dynamic = "force-dynamic";
const kinds = new Set(["hotel_reception", "travel_agency", "business_contact", "other"]);

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view partner messages.");
      const result = await client.query(
        `SELECT c.id,c.partner_type,c.contact_name,c.organization_name,c.email,c.phone,c.is_active,
                c.created_at,c.last_message_at,m.body AS last_message,
                (SELECT count(*)::int FROM erp.partner_messages x WHERE x.contact_id=c.id AND x.branch_id=c.branch_id) AS message_count,
                (SELECT count(*)::int FROM erp.partner_messages x WHERE x.contact_id=c.id AND x.branch_id=c.branch_id AND x.sender='partner') AS partner_message_count
           FROM erp.partner_contacts c
           LEFT JOIN LATERAL (
             SELECT id,body,sender FROM erp.partner_messages
              WHERE organization_id=c.organization_id AND branch_id=c.branch_id AND contact_id=c.id
              ORDER BY created_at DESC LIMIT 1
           ) m ON true
          WHERE c.branch_id=$1
          ORDER BY c.last_message_at DESC NULLS LAST,c.organization_name`,
        [tenant.identity.branchId],
      );
      return Response.json({ partners: result.rows });
    });
  } catch (error) { return apiError(error, "Partner conversations could not be loaded."); }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const partnerType = requiredText(body.partnerType, 32);
    if (!kinds.has(partnerType)) throw new ApiProblem(400, "Choose a partner type.");
    const contactName = requiredText(body.contactName, 120);
    const organizationName = requiredText(body.organizationName, 160);
    const phone = optionalText(body.phone, 40);
    const email = optionalText(body.email, 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiProblem(400, "Enter a valid email address.");
    const token = randomBytes(32).toString("base64url");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "dispatcher"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before adding a partner.");
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO erp.partner_contacts
          (organization_id,branch_id,partner_type,contact_name,organization_name,email,phone,portal_token_hash,created_by_user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [tenant.identity.organizationId,tenant.identity.branchId,partnerType,contactName,organizationName,email,phone,partnerTokenHash(token),tenant.identity.userId],
      );
      const id = inserted.rows[0]?.id;
      if (!id) throw new ApiProblem(500, "The partner conversation could not be created.");
      const greeting = `Γεια σας ${contactName}! Εδώ είναι το κοινό chat με ${organizationName}. Γράψτε μας για κρατήσεις, αλλαγές παραλαβής ή συντονισμό οχήματος. Θα σας απαντήσουμε εδώ.`;
      await client.query(
        `INSERT INTO erp.partner_messages(organization_id,branch_id,contact_id,sender,sender_label,body)
         VALUES ($1,$2,$3,'assistant','Corfu Digital assistant',$4)`,
        [tenant.identity.organizationId,tenant.identity.branchId,id,greeting],
      );
      await client.query(`UPDATE erp.partner_contacts SET last_message_at=now() WHERE organization_id=$1 AND id=$2`, [tenant.identity.organizationId,id]);
      return Response.json({ id, portalUrl: partnerPortalUrl(request, token) }, { status: 201 });
    });
  } catch (error) { return apiError(error, "The partner chat could not be created."); }
}
