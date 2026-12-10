import { ApiProblem, apiError, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";
import { canTransitionAppointment, canTransitionWorkOrder, isAppointmentStatus, isWorkOrderStatus } from "@repo/erp-core";

export const dynamic = "force-dynamic";
const roles = ["owner", "admin", "manager", "dispatcher", "staff"] as const;
const operationSectors = ["business", "accommodation", "retail", "field_service", "professional_services"] as const;
export async function PATCH(request: Request, context: { params: Promise<{ recordId: string }> }) {
  try {
    const { recordId } = await context.params;
    const body = await readJsonObject(request);
    const kind = body.kind;
    if (kind !== "work_order" && kind !== "appointment") throw new ApiProblem(400, "Choose a work order or appointment.");
    const sector = body.sector ?? "business";
    if (typeof sector !== "string" || !operationSectors.includes(sector as typeof operationSectors[number])) throw new ApiProblem(400, "Choose a valid business sector.");
    const status = requiredText(body.status, 20);
    if (kind === "work_order" ? !isWorkOrderStatus(status) : !isAppointmentStatus(status)) throw new ApiProblem(400, "The requested status is invalid.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, roles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before updating an operation.");
      const table = kind === "work_order" ? "erp.work_orders" : "erp.appointments";
      const found = await client.query<{ status: string; reference: string; title: string }>(
        `SELECT status, ${kind === "work_order" ? "work_order_number" : "appointment_number"} AS reference, title
           FROM ${table} WHERE organization_id = $1 AND branch_id = $2 AND id = $3 AND sector = $4 FOR UPDATE`,
        [tenant.identity.organizationId, tenant.identity.branchId, recordId, sector],
      );
      const current = found.rows[0];
      if (!current) throw new ApiProblem(404, "The operation was not found in this branch.");
      const allowed = kind === "work_order"
        ? isWorkOrderStatus(current.status) && isWorkOrderStatus(status) && canTransitionWorkOrder(current.status, status)
        : isAppointmentStatus(current.status) && isAppointmentStatus(status) && canTransitionAppointment(current.status, status);
      if (!allowed) throw new ApiProblem(409, `Cannot move this ${kind.replace("_", " ")} from ${current.status} to ${status}.`);
      await client.query(
        `UPDATE ${table} SET status = $5, updated_at = now() WHERE organization_id = $1 AND branch_id = $2 AND id = $3 AND sector = $4`,
        [tenant.identity.organizationId, tenant.identity.branchId, recordId, sector, status],
      );
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
         VALUES ($1,$2,$3,$4,$5,$6,jsonb_build_object('status',$7::text),jsonb_build_object('status',$8::text,'reference',$9::text,'sector',$10::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId,
          kind === "work_order" ? "work_order_status_changed" : "appointment_status_changed", kind, recordId, current.status, status, current.reference, sector],
      );
      return Response.json({ id: recordId, kind, status });
    });
  } catch (error) {
    return apiError(error, "The operation could not be updated.");
  }
}
