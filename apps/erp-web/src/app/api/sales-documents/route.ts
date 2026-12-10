import { randomBytes, randomUUID } from "node:crypto";
import { ApiProblem, apiError, optionalText, readJsonObject, requireRole, requiredText, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const roles = ["owner", "admin", "manager", "finance"] as const;

export async function GET() {
  try {
    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, roles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch to view sales documents.");
      const { rows } = await client.query(
        `SELECT d.id, d.document_type, d.document_number, d.status, d.issue_date, d.due_date, d.currency,
                d.net_total, d.tax_total, d.gross_total, d.external_tax_reference, d.source_system,
                d.counterparty_name, d.counterparty_vat, d.created_at, c.display_name AS customer_name
           FROM erp.sales_documents d
           LEFT JOIN erp.customers c ON c.organization_id = d.organization_id AND c.id = d.customer_id
          WHERE d.branch_id = $1
          ORDER BY d.issue_date DESC, d.created_at DESC
          LIMIT 500`,
        [tenant.identity.branchId],
      );
      const documentIds = rows.map((row) => row.id);
      const lines = documentIds.length ? await client.query(
        `SELECT sales_document_id, line_number, description, quantity, unit_of_measure,
                unit_net_price, net_value, vat_rate, vat_amount, vat_exemption_code, gross_value
           FROM erp.sales_document_lines
          WHERE branch_id = $1 AND sales_document_id = ANY($2::uuid[])
          ORDER BY sales_document_id, line_number`,
        [tenant.identity.branchId, documentIds],
      ) : { rows: [] as Record<string, unknown>[] };
      const byDocument = new Map<string, Record<string, unknown>[]>();
      for (const line of lines.rows) byDocument.set(String(line.sales_document_id), [...(byDocument.get(String(line.sales_document_id)) ?? []), line]);
      return Response.json({ documents: rows.map((document) => ({ ...document, lines: byDocument.get(String(document.id)) ?? [] })) });
    });
  } catch (error) {
    return apiError(error, "Sales documents could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!(["quote", "invoice", "receipt"] as unknown[]).includes(body.documentType)) throw new ApiProblem(400, "Choose a quote, invoice draft, or receipt draft.");
    const documentType = body.documentType as "quote" | "invoice" | "receipt";
    const customerId = optionalText(body.customerId, 36);
    if (customerId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(customerId)) throw new ApiProblem(400, "The customer reference is invalid.");
    const issueDate = optionalText(body.issueDate, 10) ?? new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate) || !Number.isFinite(Date.parse(`${issueDate}T00:00:00Z`))) throw new ApiProblem(400, "Enter a valid issue date.");
    const dueDate = optionalText(body.dueDate, 10);
    if (dueDate && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !Number.isFinite(Date.parse(`${dueDate}T00:00:00Z`)))) throw new ApiProblem(400, "Enter a valid due date.");
    if (!Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 100) throw new ApiProblem(400, "Add between 1 and 100 document lines.");
    const lines = body.lines.map((value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiProblem(400, "A document line is invalid.");
      const line = value as Record<string, unknown>;
      const description = requiredText(line.description, 1000);
      const quantity = Number(line.quantity);
      const unitPrice = Number(line.unitPrice);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000000 || !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1000000000) throw new ApiProblem(400, "Line quantities and prices must be valid non-negative amounts.");
      if (Math.abs(unitPrice * 100 - Math.round(unitPrice * 100)) > 1e-7) throw new ApiProblem(400, "Line prices may contain up to two decimal places.");
      const unit = optionalText(line.unit, 32);
      return { description, quantity, unitPrice, unit, netCents: Math.round(quantity * unitPrice * 100) };
    });
    const netCents = lines.reduce((sum, line) => sum + line.netCents, 0);
    if (!Number.isSafeInteger(netCents) || netCents > 999999999999) throw new ApiProblem(400, "The document total is too large.");

    return await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, roles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose an authorized branch before creating a document.");
      if (customerId) {
        const customer = await client.query(`SELECT id FROM erp.customers WHERE organization_id = $1 AND id = $2 AND (branch_id IS NULL OR branch_id = $3) AND NOT is_archived`, [tenant.identity.organizationId, customerId, tenant.identity.branchId]);
        if (!customer.rows[0]) throw new ApiProblem(400, "The selected customer is not available in this branch.");
      }
      const id = randomUUID();
      const counterpartyName = optionalText(body.counterpartyName, 200);
      const prefix = documentType === "quote" ? "Q" : documentType === "receipt" ? "R" : "I";
      const documentNumber = `CD-${prefix}-${issueDate.replaceAll("-", "")}-${randomBytes(2).toString("hex").toUpperCase()}`;
      await client.query(
        `INSERT INTO erp.sales_documents
           (organization_id, id, branch_id, customer_id, document_type, document_number, status, issue_date, due_date,
            net_total, tax_total, gross_total, source_system, counterparty_name, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,'draft',$7,$8,$9,0,$9,'corfu_erp',$10,$11)`,
        [tenant.identity.organizationId, id, tenant.identity.branchId, customerId, documentType, documentNumber, issueDate, dueDate, (netCents / 100).toFixed(2), counterpartyName, tenant.identity.userId],
      );
      for (const [index, line] of lines.entries()) {
        await client.query(
          `INSERT INTO erp.sales_document_lines
             (organization_id, id, branch_id, sales_document_id, line_number, description, quantity, unit_of_measure,
              unit_net_price, net_value, vat_amount, gross_value)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,0,$10)`,
          [tenant.identity.organizationId, randomUUID(), tenant.identity.branchId, id, index + 1, line.description, line.quantity, line.unit, line.unitPrice.toFixed(2), (line.netCents / 100).toFixed(2)],
        );
      }
      await client.query(
        `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
         VALUES ($1,$2,$3,'sales_document_draft_created','sales_document',$4,jsonb_build_object('document_number',$5::text,'document_type',$6::text,'gross_total',$7::numeric))`,
        [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, id, documentNumber, documentType, (netCents / 100).toFixed(2)],
      );
      return Response.json({ id, documentNumber, documentType, status: "draft", grossTotal: (netCents / 100).toFixed(2) }, { status: 201 });
    });
  } catch (error) {
    return apiError(error, "The sales document could not be saved.");
  }
}
