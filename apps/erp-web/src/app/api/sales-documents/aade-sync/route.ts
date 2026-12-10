import { XMLParser } from "fast-xml-parser";
import { ApiProblem, apiError, readJsonObject, requireRole, withRequestTenant } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";
const readOnlyRoles = ["owner", "admin", "finance"] as const;
const apiUrl = "https://mydatapi.aade.gr/myDATA/RequestTransmittedDocs";
const parser = new XMLParser({ removeNSPrefix: true, ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, trimValues: true });

type Dict = Record<string, unknown>;
type AadeLine = { lineNumber: number; description: string; quantity: number; unit: string | null; netValue: number; vatAmount: number; vatExemptionCode: string | null };
type AadeDocument = { mark: string; uid: string | null; qr: string | null; type: "invoice" | "credit_note" | "receipt"; number: string; issueDate: string; status: "issued" | "voided"; currency: string; netTotal: number; vatTotal: number; grossTotal: number; counterpartyName: string | null; counterpartyVat: string | null; counterpartyAddress: string | null; lines: AadeLine[] };

function dict(value: unknown): Dict { return value && typeof value === "object" && !Array.isArray(value) ? value as Dict : {}; }
function prop(source: unknown, name: string): unknown {
  const object = dict(source);
  const key = Object.keys(object).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
  return key ? object[key] : undefined;
}
function text(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "object") return text(prop(value, "#text"));
  return String(value).trim() || null;
}
function numeric(value: unknown, fallback = 0): number {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? parsed : fallback;
}
function records(value: unknown): Dict[] {
  if (Array.isArray(value)) return value.map(dict);
  return value === undefined || value === null ? [] : [dict(value)];
}
function parseIsoDate(value: unknown): string {
  const result = text(value);
  if (!result || !/^\d{4}-\d{2}-\d{2}$/.test(result)) throw new ApiProblem(502, "AADE returned a document with an invalid issue date.");
  return result;
}
function partyAddress(party: unknown): string | null {
  const address = prop(party, "address");
  return [text(prop(address, "street")), text(prop(address, "number")), text(prop(address, "postalCode")), text(prop(address, "city")), text(prop(address, "country"))].filter(Boolean).join(", ") || null;
}
function normaliseDocument(value: unknown): AadeDocument {
  const document = dict(value);
  const header = prop(document, "invoiceHeader");
  const summary = prop(document, "invoiceSummary");
  const counterpart = prop(document, "counterpart");
  const mark = text(prop(document, "mark"));
  if (!mark || !/^\d+$/.test(mark)) throw new ApiProblem(502, "AADE returned an issued document without a valid MARK.");
  const aa = text(prop(header, "aa"));
  const series = text(prop(header, "series"));
  const invoiceType = text(prop(header, "invoiceType")) ?? "";
  const type: AadeDocument["type"] = invoiceType.startsWith("5") ? "credit_note" : invoiceType.startsWith("11") || invoiceType.startsWith("8") ? "receipt" : "invoice";
  // AADE's RequestedDoc returns InvoiceRowType as repeated invoiceDetails
  // siblings on AadeBookInvoiceType, not as a nested line collection.
  const detailNodes = prop(document, "invoiceDetails");
  const lines = records(detailNodes).map((line, index) => {
    const netValue = numeric(prop(line, "netValue"));
    const vatAmount = numeric(prop(line, "vatAmount"));
    const quantity = numeric(prop(line, "quantity"), 1) || 1;
    const description = text(prop(line, "itemDescr")) ?? text(prop(line, "lineComments")) ?? `AADE line ${index + 1}`;
    return { lineNumber: Math.max(1, Math.trunc(numeric(prop(line, "lineNumber"), index + 1))), description, quantity, unit: text(prop(line, "measurementUnit")), netValue, vatAmount, vatExemptionCode: text(prop(line, "vatExemptionCategory")) };
  });
  if (!lines.length) throw new ApiProblem(502, `AADE returned document ${mark} without invoice lines.`);
  return {
    mark,
    uid: text(prop(document, "uid")),
    qr: text(prop(document, "qrCodeUrl")),
    type,
    number: `${series ? `${series}-` : ""}${aa ?? mark}`,
    issueDate: parseIsoDate(prop(header, "issueDate")),
    status: text(prop(document, "cancelledByMark")) && text(prop(document, "cancelledByMark")) !== "0" ? "voided" : "issued",
    currency: text(prop(header, "currency")) ?? "EUR",
    netTotal: numeric(prop(summary, "totalNetValue")),
    vatTotal: numeric(prop(summary, "totalVatAmount")),
    grossTotal: numeric(prop(summary, "totalGrossValue")),
    counterpartyName: text(prop(counterpart, "name")),
    counterpartyVat: text(prop(counterpart, "vatNumber")),
    counterpartyAddress: partyAddress(counterpart),
    lines,
  };
}
function parseResponse(xml: string): { documents: AadeDocument[]; nextPartitionKey: string | null; nextRowKey: string | null; cancellations: { invoiceMark: string; cancellationMark: string }[] } {
  let parsed: Dict;
  try {
    const envelope = dict(parser.parse(xml));
    const wrapped = prop(envelope, "string");
    parsed = typeof wrapped === "string" && wrapped.trimStart().startsWith("<")
      ? dict(parser.parse(wrapped))
      : envelope;
  } catch { throw new ApiProblem(502, "AADE returned a response that could not be read."); }
  const root = prop(parsed, "RequestedDoc") ?? parsed;
  const invoiceContainer = prop(root, "InvoicesDoc");
  const rawInvoices = prop(invoiceContainer, "invoice") ?? prop(invoiceContainer, "AadeBookInvoiceType");
  const cancellationContainer = prop(root, "cancelledInvoicesDoc");
  const rawCancellations = prop(cancellationContainer, "cancelledInvoice");
  const continuation = prop(root, "continuationToken");
  return {
    documents: records(rawInvoices).map(normaliseDocument),
    cancellations: records(rawCancellations).map((row) => ({ invoiceMark: text(prop(row, "invoiceMark")) ?? "", cancellationMark: text(prop(row, "cancellationMark")) ?? "" })).filter((row) => row.invoiceMark && row.cancellationMark),
    nextPartitionKey: text(prop(continuation, "nextPartitionKey")),
    nextRowKey: text(prop(continuation, "nextRowKey")),
  };
}
function dateAthens(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("day")}/${part("month")}/${part("year")}`;
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const dateFrom = typeof body.dateFrom === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(body.dateFrom) ? body.dateFrom : "01/01/2021";
    const dateTo = typeof body.dateTo === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(body.dateTo) ? body.dateTo : dateAthens(new Date());
    const userId = process.env.AADE_MYDATA_USER_ID;
    const subscriptionKey = process.env.AADE_MYDATA_SUBSCRIPTION_KEY;
    if (!userId || !subscriptionKey) throw new ApiProblem(503, "Configure an AADE myDATA API user and subscription key on the server before syncing.");
    const identity = await withRequestTenant(async (_client, tenant) => {
      requireRole(tenant, readOnlyRoles);
      if (!tenant.identity.branchId) throw new ApiProblem(400, "Choose a branch before syncing AADE documents.");
      return tenant.identity;
    });

    const documents: AadeDocument[] = [];
    const cancellations: { invoiceMark: string; cancellationMark: string }[] = [];
    let nextPartitionKey: string | null = null;
    let nextRowKey: string | null = null;
    let pagesCompleted = 0;
    for (let page = 0; page < 100; page += 1) {
      const url = new URL(apiUrl);
      url.searchParams.set("mark", "0"); url.searchParams.set("dateFrom", dateFrom); url.searchParams.set("dateTo", dateTo);
      if (nextPartitionKey) url.searchParams.set("nextPartitionKey", nextPartitionKey);
      if (nextRowKey) url.searchParams.set("nextRowKey", nextRowKey);
      const response = await fetch(url, { headers: { "aade-user-id": userId, "ocp-apim-subscription-key": subscriptionKey, accept: "application/xml" }, cache: "no-store", signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new ApiProblem(response.status === 401 || response.status === 403 ? 502 : 503, "AADE could not return documents for this API user.");
      const result = parseResponse(await response.text());
      pagesCompleted += 1;
      documents.push(...result.documents); cancellations.push(...result.cancellations);
      nextPartitionKey = result.nextPartitionKey; nextRowKey = result.nextRowKey;
      if (!nextPartitionKey && !nextRowKey) break;
      if (page === 99) throw new ApiProblem(502, "AADE returned more result partitions than the sync limit.");
    }

    const sync = await withRequestTenant(async (client, tenant) => {
      requireRole(tenant, readOnlyRoles);
      if (tenant.identity.organizationId !== identity.organizationId || tenant.identity.branchId !== identity.branchId) throw new ApiProblem(409, "The active workspace changed during the AADE sync.");
      let imported = 0;
      for (const document of documents) {
        const existingCustomer = document.counterpartyVat ? await client.query<{ id: string }>(
          `SELECT id FROM erp.customers WHERE organization_id = $1 AND tax_identifier = $2 AND (branch_id IS NULL OR branch_id = $3) AND NOT is_archived ORDER BY (branch_id = $3) DESC NULLS LAST LIMIT 1`,
          [tenant.identity.organizationId, document.counterpartyVat, tenant.identity.branchId],
        ) : { rows: [] as { id: string }[] };
        const saved = await client.query<{ id: string }>(
          `INSERT INTO erp.sales_documents
             (organization_id, branch_id, customer_id, document_type, document_number, status, issue_date,
              currency, net_total, tax_total, gross_total, external_tax_reference, source_system, source_uid,
              source_qr_url, counterparty_name, counterparty_vat, counterparty_address, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'aade_mydata',$13,$14,$15,$16,$17,$18)
           ON CONFLICT (organization_id, branch_id, external_tax_reference)
             WHERE source_system = 'aade_mydata' AND external_tax_reference IS NOT NULL
           DO UPDATE SET status = EXCLUDED.status, issue_date = EXCLUDED.issue_date, currency = EXCLUDED.currency,
             net_total = EXCLUDED.net_total, tax_total = EXCLUDED.tax_total, gross_total = EXCLUDED.gross_total,
             source_uid = EXCLUDED.source_uid, source_qr_url = EXCLUDED.source_qr_url,
             counterparty_name = EXCLUDED.counterparty_name, counterparty_vat = EXCLUDED.counterparty_vat,
             counterparty_address = EXCLUDED.counterparty_address, customer_id = COALESCE(EXCLUDED.customer_id, erp.sales_documents.customer_id), updated_at = now()
           RETURNING id`,
          [tenant.identity.organizationId, tenant.identity.branchId, existingCustomer.rows[0]?.id ?? null, document.type, document.number, document.status, document.issueDate, document.currency, document.netTotal.toFixed(2), document.vatTotal.toFixed(2), document.grossTotal.toFixed(2), document.mark, document.uid, document.qr, document.counterpartyName, document.counterpartyVat, document.counterpartyAddress, tenant.identity.userId],
        );
        const documentId = saved.rows[0]?.id;
        if (!documentId) throw new Error("AADE document import returned no record id.");
        await client.query(`DELETE FROM erp.sales_document_lines WHERE organization_id = $1 AND branch_id = $2 AND sales_document_id = $3`, [tenant.identity.organizationId, tenant.identity.branchId, documentId]);
        for (const [index, line] of document.lines.entries()) {
          await client.query(
            `INSERT INTO erp.sales_document_lines
               (organization_id, branch_id, sales_document_id, line_number, description, quantity, unit_of_measure,
                net_value, vat_amount, vat_exemption_code, gross_value)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
            [tenant.identity.organizationId, tenant.identity.branchId, documentId, line.lineNumber || index + 1, line.description, line.quantity, line.unit, line.netValue.toFixed(2), line.vatAmount.toFixed(2), line.vatExemptionCode, (line.netValue + line.vatAmount).toFixed(2)],
          );
        }
        imported += 1;
        await client.query(
          `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
           VALUES ($1,$2,$3,'aade_document_synced','sales_document',$4,jsonb_build_object('mark',$5::text,'document_number',$6::text))`,
          [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, documentId, document.mark, document.number],
        );
      }
      for (const cancellation of cancellations) {
        const changed = await client.query<{ id: string }>(
          `UPDATE erp.sales_documents SET status = 'voided', updated_at = now()
            WHERE organization_id = $1 AND branch_id = $2 AND source_system = 'aade_mydata'
              AND external_tax_reference = $3 AND status <> 'voided' RETURNING id`,
          [tenant.identity.organizationId, tenant.identity.branchId, cancellation.invoiceMark],
        );
        for (const row of changed.rows) await client.query(
          `INSERT INTO erp.audit_events (organization_id, branch_id, actor_user_id, action, entity_type, entity_id, after_data)
           VALUES ($1,$2,$3,'aade_document_cancelled','sales_document',$4,jsonb_build_object('cancellation_mark',$5::text))`,
          [tenant.identity.organizationId, tenant.identity.branchId, tenant.identity.userId, row.id, cancellation.cancellationMark],
        );
      }
      return { imported, cancellations: cancellations.length };
    });
    return Response.json({ ...sync, dateFrom, dateTo, pagesCompleted });
  } catch (error) {
    return apiError(error, "AADE documents could not be synchronized.");
  }
}
