"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, BadgeEuro, Check, FileText, Plus, Search, X, RefreshCw, ShieldCheck } from "lucide-react";
import styles from "./BusinessSales.module.css";

type DocType = "quote" | "invoice" | "receipt" | "credit_note";
type DocLine = { line_number?: number; description: string; quantity: string | number; unit_of_measure?: string | null; unit_net_price?: string | number | null; net_value: string | number; vat_rate?: string | number | null; vat_amount: string | number; vat_exemption_code?: string | null; gross_value: string | number };
type SalesDocument = { id: string; document_type: DocType; document_number: string; status: string; issue_date: string; due_date?: string | null; currency: string; net_total: string | number; tax_total: string | number; gross_total: string | number; external_tax_reference?: string | null; source_system: string; counterparty_name?: string | null; counterparty_vat?: string | null; customer_name?: string | null; lines: DocLine[] };
type DraftLine = { description: string; quantity: string; unitPrice: string; unit: string };
const euro = (value: string | number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(Number(value));
const typeNames: Record<DocType, string> = { quote: "Quote", invoice: "Invoice draft", receipt: "Receipt draft", credit_note: "Credit note" };
const localKey = "corfu-digital-erp-sales-documents-v1";

export function BusinessSales({ onBack }: { onBack: () => void }) {
  const [documents, setDocuments] = useState<SalesDocument[]>([]);
  const [remote, setRemote] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [documentType, setDocumentType] = useState<"quote" | "invoice">("quote");
  const [counterpartyName, setCounterpartyName] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([{ description: "", quantity: "1", unitPrice: "", unit: "each" }]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await apiFetch("/api/sales-documents", { cache: "no-store" });
        if (!response.ok) throw new Error("local demo");
        const data = await response.json() as { documents: SalesDocument[] };
        if (!active) return;
        setDocuments(data.documents); setRemote(true);
      } catch {
        try { const saved = window.localStorage.getItem(localKey); if (active && saved) setDocuments(JSON.parse(saved) as SalesDocument[]); }
        catch { /* use an empty local sales book */ }
      }
    })();
    return () => { active = false; };
  }, []);
  const filtered = useMemo(() => documents.filter((document) => `${document.document_number} ${document.counterparty_name ?? document.customer_name ?? ""} ${document.external_tax_reference ?? ""} ${document.document_type} ${document.status}`.toLowerCase().includes(query.toLowerCase())), [documents, query]);
  const totals = useMemo(() => documents.reduce((value, document) => ({ net: value.net + Number(document.net_total), gross: value.gross + Number(document.gross_total) }), { net: 0, gross: 0 }), [documents]);
  const announce = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 3600); };
  const refresh = async () => {
    const response = await apiFetch("/api/sales-documents", { cache: "no-store" });
    const data = await response.json() as { documents?: SalesDocument[]; error?: string };
    if (!response.ok || !data.documents) throw new Error(data.error ?? "Sales documents could not be refreshed.");
    setDocuments(data.documents);
  };
  const addLine = () => setLines((current) => [...current, { description: "", quantity: "1", unitPrice: "", unit: "each" }]);
  const updateLine = (index: number, patch: Partial<DraftLine>) => setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  const lineTotal = (line: DraftLine) => Math.round((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0) * 100) / 100;
  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    const payload = { documentType, counterpartyName: counterpartyName.trim() || null, issueDate, dueDate: dueDate || null, lines: lines.map((line) => ({ description: line.description.trim(), quantity: Number(line.quantity), unitPrice: Number(line.unitPrice), unit: line.unit || null })) };
    try {
      if (remote) {
        const response = await apiFetch("/api/sales-documents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const data = await response.json() as { error?: string; documentNumber?: string };
        if (!response.ok) throw new Error(data.error ?? "Document could not be saved.");
        await refresh(); announce(`${data.documentNumber ?? "Draft"} saved.`);
      } else {
        const net = lines.reduce((sum, line) => sum + lineTotal(line), 0);
        const prefix = documentType === "quote" ? "Q" : "I";
        const document: SalesDocument = { id: `local-sales-${Date.now()}`, document_type: documentType, document_number: `LOCAL-${prefix}-${String(documents.length + 1).padStart(4, "0")}`, status: "draft", issue_date: issueDate, due_date: dueDate || null, currency: "EUR", net_total: net.toFixed(2), tax_total: "0.00", gross_total: net.toFixed(2), source_system: "corfu_erp", counterparty_name: payload.counterpartyName, lines: lines.map((line, index) => ({ line_number: index + 1, description: line.description, quantity: line.quantity, unit_of_measure: line.unit, unit_net_price: line.unitPrice, net_value: lineTotal(line).toFixed(2), vat_amount: "0.00", gross_value: lineTotal(line).toFixed(2) })) };
        const next = [document, ...documents]; setDocuments(next); window.localStorage.setItem(localKey, JSON.stringify(next)); announce(`${document.document_number} saved as an internal draft.`);
      }
      setFormOpen(false); setCounterpartyName(""); setDueDate(""); setLines([{ description: "", quantity: "1", unitPrice: "", unit: "each" }]);
    } catch (error) { announce(error instanceof Error ? error.message : "Document could not be saved."); }
    finally { setBusy(false); }
  };
  const syncAade = async () => {
    if (!remote) return;
    setBusy(true);
    try {
      const response = await apiFetch("/api/sales-documents/aade-sync", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const data = await response.json() as { imported?: number; cancellations?: number; error?: string };
      if (!response.ok) throw new Error(data.error ?? "AADE sync could not be completed.");
      await refresh(); announce(`AADE sync complete · ${data.imported ?? 0} documents checked · ${data.cancellations ?? 0} cancellations.`);
    } catch (error) { announce(error instanceof Error ? error.message : "AADE sync could not be completed."); }
    finally { setBusy(false); }
  };

  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to business overview"><ArrowLeft size={17}/></button><span className={styles.logo}><FileText size={17}/></span><div><b>Sales & invoices</b><small>Shared business core</small></div><span className={styles.live}>{remote ? "TENANT DATABASE" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.heading}><div><span className={styles.kicker}>SALES DOCUMENTS</span><h1>Keep each sale<br/>in view.</h1><p>Quotes and invoice drafts, with read-only import of documents already transmitted to AADE.</p></div><div className={styles.actions}><label className={styles.search}><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search number, customer, MARK"/></label><button className={styles.primary} onClick={() => setFormOpen(true)}><Plus size={16}/>New draft</button></div></section>
      <section className={styles.metrics}><article><small>DOCUMENTS</small><b>{documents.length}</b><span>Saved in this workspace</span></article><article><small>NET VALUE</small><b>{euro(totals.net)}</b><span>Current document list</span></article><article><small>AADE CONNECTION</small><b>{remote ? "Ready to sync" : "Not connected"}</b><span>{remote ? "Read-only API import" : "Requires tenant sign-in and database"}</span></article></section>
      <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Sales book <small>{filtered.length} documents</small></h2><p>Imported AADE documents keep their MARK and original totals.</p></div><div className={styles.panelActions}>{remote && <button className={styles.secondary} disabled={busy} onClick={() => void syncAade()}><RefreshCw size={15}/>Sync AADE</button>}</div></div>
        {filtered.length ? <div className={styles.tableWrap}><table><thead><tr><th>DOCUMENT</th><th>CUSTOMER / RECIPIENT</th><th>ISSUED</th><th>NET</th><th>VAT</th><th>TOTAL</th><th>STATUS</th><th>SOURCE</th></tr></thead><tbody>{filtered.map((document) => <tr key={document.id}><td><b>{typeNames[document.document_type] ?? document.document_type}</b><small>{document.document_number}{document.external_tax_reference && ` · MARK ${document.external_tax_reference}`}</small></td><td>{document.counterparty_name ?? document.customer_name ?? "No customer linked"}{document.counterparty_vat && <small>VAT · {document.counterparty_vat}</small>}</td><td>{new Date(`${String(document.issue_date).slice(0, 10)}T00:00:00`).toLocaleDateString("el-GR")}</td><td>{euro(document.net_total)}</td><td>{euro(document.tax_total)}</td><td><strong>{euro(document.gross_total)}</strong></td><td><span className={`${styles.status} ${document.status === "issued" ? styles.issued : document.status === "voided" ? styles.voided : ""}`}>{document.status === "issued" ? "Issued" : document.status === "voided" ? "Cancelled" : "Draft"}</span></td><td>{document.source_system === "aade_mydata" ? <span className={styles.aade}><ShieldCheck size={13}/>AADE</span> : "Corfu Digital"}<small>{document.lines.length} lines</small></td></tr>)}</tbody></table></div> : <div className={styles.empty}><BadgeEuro size={23}/><b>No sales documents yet</b><span>Create internal drafts or sync your issued documents from AADE once the server API connection is configured.</span></div>}
      </section>
      <p className={styles.note}><ShieldCheck size={15}/> Draft totals currently use 0% tax until Greek VAT/myDATA calculations are verified. Drafts are internal and are not issued or transmitted.</p>
      {!remote && <p className={styles.note}>AADE sync requires an authorized ERP session, a connected PostgreSQL database, and a registered AADE REST API user configured in server secrets.</p>}
    </div>
    {formOpen && <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && setFormOpen(false)}><form className={styles.dialog} onSubmit={saveDraft}>
      <div className={styles.dialogHead}><div><span className={styles.kicker}>INTERNAL DOCUMENT</span><h2>Create a draft</h2></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={17}/></button></div>
      <div className={styles.formGrid}><label>Type<select value={documentType} onChange={(event) => setDocumentType(event.target.value as "quote" | "invoice")}><option value="quote">Quote</option><option value="invoice">Invoice draft</option></select></label><label>Customer / recipient<input value={counterpartyName} onChange={(event) => setCounterpartyName(event.target.value)} placeholder="Optional for a draft"/></label><label>Issue date<input required type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)}/></label><label>Due date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)}/></label></div>
      <div className={styles.lineHeading}><b>Lines</b><button type="button" className={styles.textButton} onClick={addLine}><Plus size={14}/>Add line</button></div>
      <div className={styles.lines}>{lines.map((line, index) => <div className={styles.line} key={index}><label>Description<input required maxLength={1000} value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })}/></label><label>Qty<input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })}/></label><label>Unit<input value={line.unit} onChange={(event) => updateLine(index, { unit: event.target.value })}/></label><label>Price (€)<input required type="number" min="0" step="0.01" value={line.unitPrice} onChange={(event) => updateLine(index, { unitPrice: event.target.value })}/></label><b className={styles.lineTotal}>{euro(lineTotal(line))}</b>{lines.length > 1 && <button type="button" className={styles.removeLine} onClick={() => setLines((current) => current.filter((_, i) => i !== index))} aria-label="Remove line"><X size={15}/></button>}</div>)}</div>
      <div className={styles.totalRow}><span>Net / draft total</span><b>{euro(lines.reduce((sum, line) => sum + lineTotal(line), 0))}</b></div><div className={styles.taxNote}>Tax is not calculated. This draft cannot be used as a fiscal invoice.</div>
      <div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={() => setFormOpen(false)}>Cancel</button><button className={styles.primary} disabled={busy}><Check size={15}/>{busy ? "Saving…" : "Save draft"}</button></div>
    </form></div>}
    {notice && <div className={styles.toast}>{notice}<button onClick={() => setNotice("")}>×</button></div>}
  </main>;
}
