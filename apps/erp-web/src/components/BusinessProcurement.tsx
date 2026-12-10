"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, Ban, Check, ChevronRight, ClipboardList, PackageCheck, Plus, Search, Truck, X } from "lucide-react";
import styles from "./BusinessProcurement.module.css";

type Supplier = { id: string; display_name: string; tax_identifier?: string | null };
type Item = { id: string; sku: string | null; name: string; unit_of_measure: string; last_unit_cost?: string | null; on_hand?: string };
type PurchaseLine = { id: string; catalog_item_id: string; item_name: string; sku: string | null; unit_of_measure: string; quantity_ordered: string; quantity_received: string; unit_cost: string; line_total: string };
type PurchaseOrder = { id: string; order_number: string; status: "draft" | "ordered" | "partially_received" | "received" | "cancelled"; order_date: string; expected_date: string | null; currency: string; net_total: string; notes: string | null; supplier_name: string; lines: PurchaseLine[] };
type Data = { orders: PurchaseOrder[]; suppliers: Supplier[]; items: Item[] };
type DraftLine = { itemId: string; quantity: string; unitCost: string };
const localKey = "corfu-digital-erp-purchasing-v1";
const supplierKey = "corfu-digital-erp-suppliers-v1";
const itemKey = "corfu-digital-erp-inventory-v1";
const empty: Data = { orders: [], suppliers: [], items: [] };
const statusNames: Record<PurchaseOrder["status"], string> = { draft: "Draft", ordered: "Ordered", partially_received: "Partially received", received: "Received", cancelled: "Cancelled" };
const euro = (value: string | number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(Number(value));
const dateToday = () => { const date = new Date(); return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0"); };
const dateLabel = (value: string) => new Intl.DateTimeFormat("el-GR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value.slice(0, 10) + "T00:00:00Z"));
const remaining = (line: PurchaseLine) => Math.max(0, Number(line.quantity_ordered) - Number(line.quantity_received));

export function BusinessProcurement({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<Data>(empty);
  const [remote, setRemote] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);
  const [receiptKey, setReceiptKey] = useState("");
  const [receiptQuantities, setReceiptQuantities] = useState<Record<string, string>>({});
  const [supplierId, setSupplierId] = useState("");
  const [orderDate, setOrderDate] = useState(dateToday());
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [draftLines, setDraftLines] = useState<DraftLine[]>([{ itemId: "", quantity: "1", unitCost: "" }]);

  const load = async () => {
    const response = await apiFetch("/api/purchasing", { cache: "no-store" });
    if (!response.ok) throw new Error("local demo mode");
    const result = await response.json() as Data;
    setData(result); setRemote(true);
  };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await apiFetch("/api/purchasing", { cache: "no-store" });
        if (!response.ok) throw new Error("local demo mode");
        const result = await response.json() as Data;
        if (active) { setData(result); setRemote(true); }
      } catch {
        try {
          const orders = JSON.parse(window.localStorage.getItem(localKey) ?? "[]") as PurchaseOrder[];
          const suppliers = JSON.parse(window.localStorage.getItem(supplierKey) ?? "[]") as Supplier[];
          const items = JSON.parse(window.localStorage.getItem(itemKey) ?? "[]") as Item[];
          if (active) setData({ orders, suppliers, items });
        } catch { if (active) setData(empty); }
      }
    })();
    return () => { active = false; };
  }, []);
  const filtered = useMemo(() => data.orders.filter((order) => (order.order_number + " " + order.supplier_name + " " + order.status + " " + (order.notes ?? "")).toLowerCase().includes(query.toLowerCase())), [data.orders, query]);
  const openOrders = data.orders.filter((order) => ["ordered", "partially_received"].includes(order.status)).length;
  const awaiting = data.orders.filter((order) => ["ordered", "partially_received"].includes(order.status)).reduce((sum, order) => sum + order.lines.reduce((inner, line) => inner + remaining(line) * Number(line.unit_cost), 0), 0);
  const announce = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 3500); };
  const refresh = async () => {
    const response = await apiFetch("/api/purchasing", { cache: "no-store" });
    const result = await response.json() as Data & { error?: string };
    if (!response.ok || !result.orders) throw new Error(result.error ?? "Purchasing records could not be refreshed.");
    setData(result);
  };
  const selectedItem = (id: string) => data.items.find((item) => item.id === id);
  const updateLine = (index: number, patch: Partial<DraftLine>) => setDraftLines((current) => current.map((line, at) => at === index ? { ...line, ...patch } : line));
  const draftTotal = draftLines.reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitCost) || 0), 0);
  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    try {
      const lines = draftLines.map((line) => ({ itemId: line.itemId, quantity: Number(line.quantity), unitCost: Number(line.unitCost) }));
      if (lines.some((line) => !line.itemId || line.quantity <= 0 || !Number.isFinite(line.unitCost) || line.unitCost < 0)) throw new Error("Choose an item and enter a valid quantity and unit cost on every line.");
      if (remote) {
        const response = await apiFetch("/api/purchasing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ supplierId, orderDate, expectedDate: expectedDate || null, notes: notes.trim() || null, lines }) });
        const result = await response.json() as { error?: string; orderNumber?: string };
        if (!response.ok) throw new Error(result.error ?? "Purchase order could not be saved.");
        await refresh(); announce((result.orderNumber ?? "Purchase order") + " saved as draft.");
      } else {
        const supplier = data.suppliers.find((item) => item.id === supplierId);
        if (!supplier) throw new Error("Add or choose a supplier first.");
        const order: PurchaseOrder = {
          id: "local-po-" + Date.now(), order_number: "LOCAL-PO-" + String(data.orders.length + 1).padStart(4, "0"),
          status: "draft", order_date: orderDate, expected_date: expectedDate || null, currency: "EUR", net_total: draftTotal.toFixed(2),
          notes: notes.trim() || null, supplier_name: supplier.display_name,
          lines: lines.map((line) => {
            const item = selectedItem(line.itemId)!;
            return { id: "local-line-" + Math.random().toString(16).slice(2), catalog_item_id: item.id, item_name: item.name, sku: item.sku, unit_of_measure: item.unit_of_measure, quantity_ordered: line.quantity.toFixed(3), quantity_received: "0.000", unit_cost: line.unitCost.toFixed(4), line_total: (line.quantity * line.unitCost).toFixed(2) };
          }),
        };
        const orders = [order, ...data.orders]; setData({ ...data, orders }); window.localStorage.setItem(localKey, JSON.stringify(orders));
        announce(order.order_number + " saved as draft.");
      }
      setCreateOpen(false); setSupplierId(""); setExpectedDate(""); setNotes(""); setDraftLines([{ itemId: "", quantity: "1", unitCost: "" }]);
    } catch (error) { announce(error instanceof Error ? error.message : "Purchase order could not be saved."); }
    finally { setBusy(false); }
  };
  const action = async (order: PurchaseOrder, next: "order" | "cancel") => {
    setBusy(true);
    try {
      if (remote) {
        const response = await apiFetch("/api/purchasing/" + order.id, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: next }) });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Purchase order could not be updated.");
        await refresh();
      } else {
        const orders = data.orders.map((row) => row.id === order.id ? { ...row, status: next === "order" ? "ordered" as const : "cancelled" as const } : row);
        setData({ ...data, orders }); window.localStorage.setItem(localKey, JSON.stringify(orders));
      }
      announce(next === "order" ? order.order_number + " sent to supplier." : order.order_number + " cancelled.");
    } catch (error) { announce(error instanceof Error ? error.message : "Purchase order could not be updated."); }
    finally { setBusy(false); }
  };
  const startReceive = (order: PurchaseOrder) => {
    setReceiving(order); setReceiptKey(crypto.randomUUID());
    setReceiptQuantities(Object.fromEntries(order.lines.map((line) => [line.id, remaining(line).toFixed(3)])));
  };
  const receive = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!receiving) return; setBusy(true);
    try {
      const lines = receiving.lines.map((line) => ({ lineId: line.id, quantity: Number(receiptQuantities[line.id] || 0) })).filter((line) => line.quantity > 0);
      if (!lines.length) throw new Error("Enter a positive received quantity on at least one line.");
      if (remote) {
        const response = await apiFetch("/api/purchasing/" + receiving.id, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "receive", idempotencyKey: receiptKey, lines }) });
        const result = await response.json() as { error?: string; status?: string };
        if (!response.ok) throw new Error(result.error ?? "Stock receipt could not be saved.");
        await refresh(); announce(result.status === "received" ? "Purchase order received. Stock ledger updated." : "Partial receipt saved. Stock ledger updated.");
      } else {
        const receivedByLine = new Map(lines.map((line) => [line.lineId, line.quantity]));
        const orders = data.orders.map((order) => {
          if (order.id !== receiving.id) return order;
          const updatedLines = order.lines.map((line) => ({ ...line, quantity_received: (Number(line.quantity_received) + (receivedByLine.get(line.id) ?? 0)).toFixed(3) }));
          return { ...order, lines: updatedLines, status: updatedLines.every((line) => Number(line.quantity_received) >= Number(line.quantity_ordered)) ? "received" as const : "partially_received" as const };
        });
        const items = data.items.map((item) => {
          const amount = receiving.lines.filter((line) => line.catalog_item_id === item.id).reduce((sum, line) => sum + (receivedByLine.get(line.id) ?? 0), 0);
          const sourceLine = receiving.lines.find((line) => line.catalog_item_id === item.id);
          return amount ? { ...item, on_hand: (Number(item.on_hand ?? 0) + amount).toFixed(3), last_unit_cost: sourceLine?.unit_cost ?? item.last_unit_cost } : item;
        });
        setData({ ...data, orders, items }); window.localStorage.setItem(localKey, JSON.stringify(orders)); window.localStorage.setItem(itemKey, JSON.stringify(items));
        announce("Stock receipt saved to the local demo inventory.");
      }
      setReceiving(null);
    } catch (error) { announce(error instanceof Error ? error.message : "Stock receipt could not be saved."); }
    finally { setBusy(false); }
  };

  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to business workspace"><ArrowLeft size={17}/></button><span className={styles.logo}><Truck size={17}/></span><div><b>Purchasing</b><small>Suppliers · purchase orders · receipts</small></div><span className={styles.live}>{remote ? "TENANT DATABASE" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.heading}><div><span className={styles.kicker}>PROCURE TO STOCK</span><h1>From supplier to shelf.</h1><p>Create purchase orders, track outstanding deliveries and post received quantities into the branch stock ledger.</p></div><button className={styles.primary} onClick={() => setCreateOpen(true)}><Plus size={15}/>New purchase order</button></section>
      <section className={styles.metrics}><article><small>ORDERS</small><b>{data.orders.length}</b><span>all purchase orders</span></article><article><small>AWAITING DELIVERY</small><b>{openOrders}</b><span>ordered or partly received</span></article><article><small>OPEN ORDER VALUE</small><b>{euro(awaiting)}</b><span>remaining quantities at cost</span></article></section>
      <section className={styles.panel}><div className={styles.toolbar}><div><h2>Purchase orders <small>{filtered.length} records</small></h2><p>Every receipt posts an append-only inventory movement.</p></div><label className={styles.search}><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search supplier or reference…"/></label></div>
        {filtered.length ? <div className={styles.tableWrap}><table><thead><tr><th>ORDER / SUPPLIER</th><th>LINES</th><th>ORDERED</th><th>EXPECTED</th><th>VALUE</th><th>STATUS / ACTIONS</th></tr></thead><tbody>{filtered.map((order) => <tr key={order.id}><td><b>{order.order_number}</b><small>{order.supplier_name}</small></td><td><b>{order.lines.length} items</b><small>{order.lines.slice(0, 2).map((line) => line.item_name).join(" · ")}{order.lines.length > 2 ? " +" + (order.lines.length - 2) : ""}</small></td><td>{dateLabel(order.order_date)}</td><td>{order.expected_date ? dateLabel(order.expected_date) : "Not set"}</td><td><b>{euro(order.net_total)}</b><small>Net purchase cost</small></td><td><span className={styles.status + " " + (styles["status_" + order.status] ?? "")}>{statusNames[order.status]}</span><div className={styles.rowActions}>{order.status === "draft" && <><button disabled={busy} className={styles.action} onClick={() => void action(order, "order")}>Mark ordered <ChevronRight size={12}/></button><button disabled={busy} className={styles.cancel} aria-label="Cancel purchase order" onClick={() => void action(order, "cancel")}><Ban size={13}/></button></>}{["ordered", "partially_received"].includes(order.status) && <><button disabled={busy} className={styles.action} onClick={() => startReceive(order)}><PackageCheck size={13}/>Receive stock</button><button disabled={busy} className={styles.cancel} aria-label="Cancel purchase order" onClick={() => void action(order, "cancel")}><Ban size={13}/></button></>}</div></td></tr>)}</tbody></table></div> : <div className={styles.empty}><ClipboardList size={23}/><b>No purchase orders yet</b><span>Add suppliers and tracked stock items first, then create an order and receive its goods into inventory.</span></div>}
      </section>
      <p className={styles.note}><Check size={14}/> Purchase order totals are net stock costs. VAT, supplier bills and payment settlement remain separate accounting steps.</p>
      <p className={styles.foot}>{remote ? "Orders and stock receipts are scoped to this organization and branch." : "LOCAL DEMO · Orders and receipts are stored in this browser; receipts also update local demo inventory."}</p>
    </div>
    {createOpen && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && setCreateOpen(false)}><form className={styles.dialog} onSubmit={submitOrder}><div className={styles.dialogHeader}><div><span className={styles.kicker}>SUPPLIER ORDER</span><h2>Create a purchase order</h2></div><button type="button" onClick={() => setCreateOpen(false)} aria-label="Close"><X size={17}/></button></div><div className={styles.formRow}><label>Supplier<select required value={supplierId} onChange={(event) => setSupplierId(event.target.value)}><option value="">Choose supplier</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.display_name}{supplier.tax_identifier ? " · " + supplier.tax_identifier : ""}</option>)}</select></label><label>Order date<input required type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)}/></label></div><label>Expected delivery date<input type="date" min={orderDate} value={expectedDate} onChange={(event) => setExpectedDate(event.target.value)}/></label><div className={styles.lineHeading}><b>Order lines</b><button type="button" className={styles.textButton} onClick={() => setDraftLines((current) => [...current, { itemId: "", quantity: "1", unitCost: "" }])}><Plus size={13}/>Add line</button></div><div className={styles.lines}>{draftLines.map((line, index) => <div key={index} className={styles.line}><label>Stock item<select required value={line.itemId} onChange={(event) => { const item = selectedItem(event.target.value); updateLine(index, { itemId: event.target.value, unitCost: line.unitCost || item?.last_unit_cost || "" }); }}><option value="">Choose item</option>{data.items.map((item) => <option key={item.id} value={item.id}>{item.name}{item.sku ? " · " + item.sku : ""} · {item.unit_of_measure}</option>)}</select></label><label>Qty<input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })}/></label><label>Unit cost (€)<input required type="number" min="0" step="0.0001" value={line.unitCost} onChange={(event) => updateLine(index, { unitCost: event.target.value })}/></label><b className={styles.lineTotal}>{euro((Number(line.quantity) || 0) * (Number(line.unitCost) || 0))}</b>{draftLines.length > 1 && <button type="button" className={styles.remove} onClick={() => setDraftLines((current) => current.filter((_, at) => at !== index))} aria-label="Remove line"><X size={14}/></button>}</div>)}</div><label>Notes<textarea rows={2} maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Delivery instructions or internal notes"/></label><div className={styles.total}><span>Net purchase cost</span><b>{euro(draftTotal)}</b></div>{(!data.suppliers.length || !data.items.length) && <p className={styles.formHint}>Add at least one supplier and one tracked stock item in the shared business modules first.</p>}<div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={() => setCreateOpen(false)}>Cancel</button><button className={styles.primary} disabled={busy || !data.suppliers.length || !data.items.length}><Check size={14}/>{busy ? "Saving…" : "Save draft order"}</button></div></form></div>}
    {receiving && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && setReceiving(null)}><form className={styles.dialog} onSubmit={receive}><div className={styles.dialogHeader}><div><span className={styles.kicker}>STOCK RECEIPT · {receiving.order_number}</span><h2>Receive delivered quantities</h2></div><button type="button" onClick={() => setReceiving(null)} aria-label="Close"><X size={17}/></button></div><p className={styles.dialogIntro}>Enter what arrived from {receiving.supplier_name}. Only received quantities are added to stock.</p><div className={styles.receiveLines}>{receiving.lines.map((line) => <label key={line.id}><span><b>{line.item_name}</b><small>{Number(line.quantity_received).toLocaleString("el-GR")} received of {Number(line.quantity_ordered).toLocaleString("el-GR")} {line.unit_of_measure} · {remaining(line).toLocaleString("el-GR")} remaining</small></span><input aria-label={"Receive quantity for " + line.item_name} type="number" min="0" max={remaining(line)} step="0.001" value={receiptQuantities[line.id] ?? "0"} onChange={(event) => setReceiptQuantities({ ...receiptQuantities, [line.id]: event.target.value })}/></label>)}</div><p className={styles.formHint}>The receipt is saved once per reference, so retrying the same request cannot add stock twice.</p><div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={() => setReceiving(null)}>Cancel</button><button className={styles.primary} disabled={busy}><PackageCheck size={14}/>{busy ? "Posting…" : "Post receipt to stock"}</button></div></form></div>}
    {notice && <div className={styles.toast}>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={13}/></button></div>}
  </main>;
}
