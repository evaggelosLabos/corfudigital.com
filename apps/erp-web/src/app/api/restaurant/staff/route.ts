import { randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager", "waiter", "cashier", "cook", "bar_staff", "staff"]);
      const { rows } = await client.query(
        `SELECT id, display_name, job_category, phone, user_id, is_active
           FROM erp.staff_profiles
          WHERE branch_id = $1 AND is_active AND job_category IN ('waiter','cook','bar_staff','manager')
          ORDER BY job_category, display_name`,
        [tenant.identity.branchId],
      );
      return Response.json({ staff: rows });
    });
  } catch (error) {
    return apiError(error, "Restaurant staff could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const displayName = requiredText(body.displayName, 160);
    const phone = optionalText(body.phone, 48);
    const jobCategory = body.jobCategory;
    if (jobCategory !== "waiter" && jobCategory !== "cook" && jobCategory !== "bar_staff") throw new ApiProblem(400, "Choose waiter, cook, or bar staff.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, ["owner", "admin", "manager"]);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before adding restaurant staff.");
      const staffId = randomUUID();
      const { rows } = await client.query(
        `INSERT INTO erp.staff_profiles (organization_id, id, branch_id, display_name, job_category, phone)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING id, display_name, job_category, phone, user_id, is_active`,
        [tenant.identity.organizationId, staffId, tenant.identity.branchId, displayName, jobCategory, phone],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'staff_added','staff_profile',$4,jsonb_build_object('display_name',$5::text,'job_category',$6::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, staffId, displayName, jobCategory],
      );
      return Response.json({ staff: rows[0] }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "Restaurant staff could not be added.");
  }
}
