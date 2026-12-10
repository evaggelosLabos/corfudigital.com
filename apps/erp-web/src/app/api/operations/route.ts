import { randomBytes, randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredDate, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const operationSectors = ["business", "accommodation", "retail", "field_service", "professional_services"] as const;
const readRoles = ["owner", "admin", "manager", "finance", "dispatcher", "staff"] as const;
const writeRoles = ["owner", "admin", "manager", "dispatcher", "staff"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeReference(prefix: "WO" | "AP", date: Date) {
  const ymd = date.toISOString().slice(0, 10).replaceAll("-", "");
  return `CD-${prefix}-${ymd}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export async function GET(request: Request) {
  try {
    const sector = new URL(request.url).searchParams.get("sector") ?? "business";
    if (!operationSectors.includes(sector as typeof operationSectors[number])) throw new ApiProblem(400, "Choose a valid business sector.");
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, readRoles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view operations.");
      const [workOrders, appointments] = await Promise.all([
        client.query(
          `SELECT w.id, w.work_order_number AS reference, w.customer_id,
                  COALESCE(c.display_name, w.customer_name) AS customer_name, w.title, w.description,
                  w.service_location AS location, w.assigned_to, w.priority, w.status,
                  w.scheduled_at, w.due_at, w.quoted_total, w.currency, w.created_at
             FROM erp.work_orders w LEFT JOIN erp.customers c
               ON c.organization_id = w.organization_id AND c.id = w.customer_id
            WHERE w.branch_id = $1 AND w.sector = $2 ORDER BY COALESCE(w.scheduled_at, w.created_at) DESC LIMIT 300`,
          [tenant.identity.branchId, sector],
        ),
        client.query(
          `SELECT a.id, a.appointment_number AS reference, a.customer_id,
                  COALESCE(c.display_name, a.customer_name) AS customer_name, a.title, a.location,
                  a.assigned_to, a.starts_at, a.ends_at, a.status, a.notes, a.created_at
             FROM erp.appointments a LEFT JOIN erp.customers c
               ON c.organization_id = a.organization_id AND c.id = a.customer_id
            WHERE a.branch_id = $1 AND a.sector = $2 ORDER BY a.starts_at DESC LIMIT 300`,
          [tenant.identity.branchId, sector],
        ),
      ]);
      return Response.json({ workOrders: workOrders.rows, appointments: appointments.rows });
    });
  } catch (error) {
    return apiError(error, "Business operations could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const kind = body.kind;
    if (kind !== "work_order" && kind !== "appointment") throw new ApiProblem(400, "Choose a work order or appointment.");
    const sector = body.sector ?? "business";
    if (typeof sector !== "string" || !operationSectors.includes(sector as typeof operationSectors[number])) throw new ApiProblem(400, "Choose a valid business sector.");
    const customerName = requiredText(body.customerName, 200);
    const customerId = optionalText(body.customerId, 36);
    if (customerId && !uuidPattern.test(customerId)) throw new ApiProblem(400, "The customer reference is invalid.");
    const title = requiredText(body.title, 200);
    const assignedTo = optionalText(body.assignedTo, 160);
    const location = optionalText(body.location, 300);
    const details = optionalText(body.details, 4000);

    let startAt: Date | null = null;
    let endAt: Date | null = null;
    let dueAt: Date | null = null;
    let priority: "low" | "normal" | "high" | "urgent" = "normal";
    if (kind === "work_order") {
      const rawPriority = body.priority ?? "normal";
      if (!["low", "normal", "high", "urgent"].includes(String(rawPriority))) throw new ApiProblem(400, "Choose a valid priority.");
      priority = rawPriority as typeof priority;
      startAt = body.scheduledAt ? requiredDate(body.scheduledAt) : null;
      dueAt = body.dueAt ? requiredDate(body.dueAt) : null;
      if (startAt && dueAt && dueAt < startAt) throw new ApiProblem(400, "The due time must be after the scheduled time.");
    } else {
      startAt = requiredDate(body.startsAt);
      endAt = requiredDate(body.endsAt);
      if (endAt <= startAt) throw new ApiProblem(400, "The appointment end time must be after its start time.");
    }

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, writeRoles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before creating an operation.");
      if (customerId) {
        const customer = await client.query(
          `SELECT id FROM erp.customers WHERE organization_id = $1 AND id = $2
             AND (branch_id IS NULL OR branch_id = $3) AND NOT is_archived`,
          [tenant.identity.organizationId, customerId, tenant.identity.branchId],
        );
        if (!customer.rowCount) throw new ApiProblem(400, "The selected customer is not available in this branch.");
      }
      const id = randomUUID();
      const now = new Date();
      const reference = makeReference(kind === "work_order" ? "WO" : "AP", startAt ?? now);
      if (kind === "work_order") {
        await client.query(
          `INSERT INTO erp.work_orders
             (organization_id, id, branch_id, work_order_number, sector, customer_id, customer_name, title,
              description, service_location, assigned_to, priority, status, scheduled_at, due_at, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
          [tenant.identity.organizationId, id, tenant.identity.branchId, reference, sector, customerId, customerName,
            title, details, location, assignedTo, priority, startAt ? "scheduled" : "open", startAt, dueAt, tenant.identity.userId],
        );
      } else {
        await client.query(
          `INSERT INTO erp.appointments
             (organization_id, id, branch_id, appointment_number, sector, customer_id, customer_name, title,
              location, assigned_to, starts_at, ends_at, status, notes, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'booked',$13,$14)`,
          [tenant.identity.organizationId, id, tenant.identity.branchId, reference, sector, customerId, customerName,
            title, location, assignedTo, startAt, endAt, details, tenant.identity.userId],
        );
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,$4,$5,$6,jsonb_build_object('reference',$7::text,'title',$8::text,'customer',$9::text,'status',$10::text,'sector',$11::text))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId,
          kind === "work_order" ? "work_order_created" : "appointment_created", kind, id, reference, title, customerName,
          kind === "work_order" ? (startAt ? "scheduled" : "open") : "booked", sector],
      );
      return Response.json({ id, reference, kind, status: kind === "appointment" ? "booked" : startAt ? "scheduled" : "open" }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The business operation could not be saved.");
  }
}
