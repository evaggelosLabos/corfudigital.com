"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, Archive, Building2, Check, Package, Plus, Search, Users, X } from "lucide-react";
import styles from "./BusinessCore.module.css";

type Mode = "customers" | "suppliers" | "inventory";
type Customer = { id: string; customer_number: string; display_name: string; tax_identifier: string | null; billing_address: string | null; email: string | null; phone: string | null; preferred_language: string; notes: string | null; created_at: string };
type Supplier = { id: string; display_name: string; tax_identifier: string | null; email: string | null; phone: string | null; notes: string | null; created_at: string };
type StockItem = { id: string; sku: string | null; name: string; item_type: "product" | "ingredient"; category: string | null; unit_of_measure: string; unit_price: string; on_hand: string; last_unit_cost: string | null; last_movement_at: string | null };
type Movement = "receipt" | "sale" | "waste" | "transfer_in" | "transfer_out" | "adjustment" | "return";

const euro = (value: string | number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(Number(value));
const movementLabels: Record<Movement, string> = { receipt: "Receive stock", sale: "Sale / usage", waste: "Waste", transfer_in: "Transfer in", transfer_out: "Transfer out", adjustment: "Count adjustment", return: "Return" };

export function BusinessCore({ mode, onBack }: { mode: Mode; onBack: () => void }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [items, setItems] = useState<StockItem[]>([]);
  const [remote, setRemote] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [stockFormOpen, setStockFormOpen] = useState(false);
  const [movementItem, setMovementItem] = useState<StockItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [customerForm, setCustomerForm] = useState({ displayName: "", taxIdentifier: "", billingAddress: "", email: "", phone: "", notes: "" });
  const [supplierForm, setSupplierForm] = useState({ displayName: "", taxIdentifier: "", email: "", phone: "", notes: "" });
  const [stockForm, setStockForm] = useState({ name: "", sku: "", itemType: "product" as "product" | "ingredient", category: "", unitOfMeasure: "each", unitPrice: "0", openingQuantity: "0", unitCost: "" });
  const [movementForm, setMovementForm] = useState({ movementType: "receipt" as Movement, quantity: "", direction: "increase" as "increase" | "decrease", unitCost: "", note: "" });

  useEffect(() => {
    let active = true;
    const url = mode === "customers" ? "/api/customers" : mode === "suppliers" ? "/api/suppliers" : "/api/inventory";
    const localKey = mode === "customers" ? "corfu-digital-erp-customers-v1" : mode === "suppliers" ? "corfu-digital-erp-suppliers-v1" : "corfu-digital-erp-inventory-v1";
    void (async () => {
      try {
        const response = await apiFetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error("local demo mode");
        const data = await response.json();
        if (!active) return;
        if (mode === "customers") setCustomers(data.customers);
        else if (mode === "suppliers") setSuppliers(data.suppliers);
        else setItems(data.items);
        setRemote(true);
      } catch {
        try {
          const saved = window.localStorage.getItem(localKey);
          if (!active || !saved) return;
          const data = JSON.parse(saved);
          if (mode === "customers") setCustomers(data as Customer[]);
          else if (mode === "suppliers") setSuppliers(data as Supplier[]);
          else setItems(data as StockItem[]);
        } catch { /* start with an empty local workspace */ }
      }
    })();
    return () => { active = false; };
  }, [mode]);

  const filteredCustomers = useMemo(() => customers.filter((customer) => `${customer.customer_number} ${customer.display_name} ${customer.phone ?? ""} ${customer.email ?? ""} ${customer.tax_identifier ?? ""}`.toLowerCase().includes(query.toLowerCase())), [customers, query]);
  const filteredSuppliers = useMemo(() => suppliers.filter((supplier) => `${supplier.display_name} ${supplier.phone ?? ""} ${supplier.email ?? ""} ${supplier.tax_identifier ?? ""}`.toLowerCase().includes(query.toLowerCase())), [suppliers, query]);
  const filteredItems = useMemo(() => items.filter((item) => `${item.sku ?? ""} ${item.name} ${item.category ?? ""} ${item.item_type}`.toLowerCase().includes(query.toLowerCase())), [items, query]);
  const announce = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(""), 2800); };
  const persistLocal = (next: Customer[] | Supplier[] | StockItem[]) => {
    if (mode === "customers") { setCustomers(next as Customer[]); window.localStorage.setItem("corfu-digital-erp-customers-v1", JSON.stringify(next)); }
    else if (mode === "suppliers") { setSuppliers(next as Supplier[]); window.localStorage.setItem("corfu-digital-erp-suppliers-v1", JSON.stringify(next)); }
    else { setItems(next as StockItem[]); window.localStorage.setItem("corfu-digital-erp-inventory-v1", JSON.stringify(next)); }
  };
  const refresh = async () => {
    const response = await apiFetch(mode === "customers" ? "/api/customers" : mode === "suppliers" ? "/api/suppliers" : "/api/inventory", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "The records could not be refreshed.");
    if (mode === "customers") setCustomers(data.customers); else if (mode === "suppliers") setSuppliers(data.suppliers); else setItems(data.items);
  };
  const saveCustomer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    try {
      const payload = { ...customerForm };
      if (remote) {
        const response = await apiFetch(editingCustomer ? `/api/customers/${editingCustomer.id}` : "/api/customers", {
          method: editingCustomer ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Customer could not be saved.");
        await refresh();
      } else {
        const nextRecord: Customer = {
          id: editingCustomer?.id ?? `demo-customer-${Date.now()}`, customer_number: editingCustomer?.customer_number ?? `LOCAL-${String(customers.length + 1).padStart(4, "0")}`,
          display_name: payload.displayName.trim(), tax_identifier: payload.taxIdentifier || null, billing_address: payload.billingAddress || null,
          email: payload.email || null, phone: payload.phone || null, preferred_language: "el", notes: payload.notes || null, created_at: editingCustomer?.created_at ?? new Date().toISOString(),
        };
        persistLocal(editingCustomer ? customers.map((customer) => customer.id === editingCustomer.id ? nextRecord : customer) : [nextRecord, ...customers]);
      }
      setCustomerFormOpen(false); setEditingCustomer(null); setCustomerForm({ displayName: "", taxIdentifier: "", billingAddress: "", email: "", phone: "", notes: "" });
      announce(editingCustomer ? "Customer details saved." : "Customer added to the shared directory.");
    } catch (error) { announce(error instanceof Error ? error.message : "Customer could not be saved."); }
    finally { setBusy(false); }
  };
  const startEdit = (customer: Customer) => {
    setEditingCustomer(customer); setCustomerForm({ displayName: customer.display_name, taxIdentifier: customer.tax_identifier ?? "", billingAddress: customer.billing_address ?? "", email: customer.email ?? "", phone: customer.phone ?? "", notes: customer.notes ?? "" }); setCustomerFormOpen(true);
  };
  const archiveCustomer = async (customer: Customer) => {
    if (remote) {
      const response = await apiFetch(`/api/customers/${customer.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Customer could not be archived."); return; }
      await refresh();
    } else persistLocal(customers.filter((item) => item.id !== customer.id));
    announce("Customer archived.");
  };
  const saveSupplier = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    try {
      const payload = { ...supplierForm };
      if (remote) {
        const response = await apiFetch(editingSupplier ? `/api/suppliers/${editingSupplier.id}` : "/api/suppliers", { method: editingSupplier ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Supplier could not be saved.");
        await refresh();
      } else {
        const supplier: Supplier = { id: editingSupplier?.id ?? `demo-supplier-${Date.now()}`, display_name: payload.displayName.trim(), tax_identifier: payload.taxIdentifier || null, email: payload.email || null, phone: payload.phone || null, notes: payload.notes || null, created_at: editingSupplier?.created_at ?? new Date().toISOString() };
        persistLocal(editingSupplier ? suppliers.map((item) => item.id === editingSupplier.id ? supplier : item) : [supplier, ...suppliers]);
      }
      setSupplierFormOpen(false); setEditingSupplier(null); setSupplierForm({ displayName: "", taxIdentifier: "", email: "", phone: "", notes: "" });
      announce(editingSupplier ? "Supplier details saved." : "Supplier added to the supplier directory.");
    } catch (error) { announce(error instanceof Error ? error.message : "Supplier could not be saved."); }
    finally { setBusy(false); }
  };
  const startEditSupplier = (supplier: Supplier) => {
    setEditingSupplier(supplier); setSupplierForm({ displayName: supplier.display_name, taxIdentifier: supplier.tax_identifier ?? "", email: supplier.email ?? "", phone: supplier.phone ?? "", notes: supplier.notes ?? "" }); setSupplierFormOpen(true);
  };
  const archiveSupplier = async (supplier: Supplier) => {
    if (remote) {
      const response = await apiFetch(`/api/suppliers/${supplier.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Supplier could not be archived."); return; }
      await refresh();
    } else persistLocal(suppliers.filter((item) => item.id !== supplier.id));
    announce("Supplier archived.");
  };
  const createStockItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    const payload = { ...stockForm, unitPrice: Number(stockForm.unitPrice), openingQuantity: Number(stockForm.openingQuantity), unitCost: stockForm.unitCost ? Number(stockForm.unitCost) : null };
    try {
      if (remote) {
        const response = await apiFetch("/api/inventory", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Inventory item could not be created.");
        await refresh();
      } else {
        const next: StockItem = { id: `local-stock-${Date.now()}`, sku: payload.sku || null, name: payload.name.trim(), item_type: payload.itemType, category: payload.category || null, unit_of_measure: payload.unitOfMeasure, unit_price: payload.unitPrice.toFixed(2), on_hand: payload.openingQuantity.toFixed(3), last_unit_cost: payload.unitCost?.toFixed(2) ?? null, last_movement_at: payload.openingQuantity > 0 ? new Date().toISOString() : null };
        persistLocal([next, ...items]);
      }
      setStockFormOpen(false); setStockForm({ name: "", sku: "", itemType: "product", category: "", unitOfMeasure: "each", unitPrice: "0", openingQuantity: "0", unitCost: "" });
      announce("Inventory item created.");
    } catch (error) { announce(error instanceof Error ? error.message : "Inventory item could not be created."); }
    finally { setBusy(false); }
  };
  const recordMovement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!movementItem) return;
    setBusy(true);
    const amount = Number(movementForm.quantity);
    const payload = { movementType: movementForm.movementType, quantity: amount, direction: movementForm.direction, unitCost: movementForm.unitCost ? Number(movementForm.unitCost) : undefined, note: movementForm.note };
    const defaultDirection = ["receipt", "transfer_in", "return"].includes(movementForm.movementType) ? 1 : ["sale", "waste", "transfer_out"].includes(movementForm.movementType) ? -1 : movementForm.direction === "increase" ? 1 : -1;
    try {
      if (remote) {
        const response = await apiFetch(`/api/inventory/${movementItem.id}/movements`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Stock movement could not be recorded.");
        await refresh();
      } else {
        const onHand = Number(movementItem.on_hand) + defaultDirection * amount;
        if (onHand < 0) throw new Error(`Not enough stock. Current on hand: ${movementItem.on_hand}.`);
        persistLocal(items.map((item) => item.id === movementItem.id ? { ...item, on_hand: onHand.toFixed(3), last_unit_cost: payload.unitCost?.toFixed(2) ?? item.last_unit_cost, last_movement_at: new Date().toISOString() } : item));
      }
      setMovementItem(null); setMovementForm({ movementType: "receipt", quantity: "", direction: "increase", unitCost: "", note: "" });
      announce("Stock movement saved to the item ledger.");
    } catch (error) { announce(error instanceof Error ? error.message : "Stock movement could not be recorded."); }
    finally { setBusy(false); }
  };

  const title = mode === "customers" ? "Customers" : mode === "suppliers" ? "Suppliers" : "Inventory";
  const subtitle = mode === "customers" ? "One shared customer directory for bookings, orders and services." : mode === "suppliers" ? "Keep vendor contacts and tax details ready for purchasing across your business." : "Products and ingredients, with a movement ledger per branch.";
  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to business overview"><ArrowLeft size={17}/></button><span className={styles.logo}>{mode === "customers" ? <Users size={17}/> : mode === "suppliers" ? <Building2 size={17}/> : <Package size={17}/>}</span><div><b>{title}</b><small>Shared business core</small></div><span className={styles.live}>{remote ? "TENANT DATABASE" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.heading}><div><span className={styles.kicker}>{mode === "customers" ? "CUSTOMER RELATIONSHIPS" : mode === "suppliers" ? "PURCHASING & VENDORS" : "STOCK CONTROL"}</span><h1>{mode === "customers" ? <>Know who<br/>you serve.</> : mode === "suppliers" ? <>Know who<br/>supplies you.</> : <>See what is<br/>on the shelf.</>}</h1><p>{subtitle}</p></div><div className={styles.headingActions}><label className={styles.search}><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={mode === "customers" ? "Find a customer" : mode === "suppliers" ? "Find a supplier" : "Find an item"}/></label><button className={styles.primary} onClick={() => mode === "customers" ? setCustomerFormOpen(true) : mode === "suppliers" ? setSupplierFormOpen(true) : setStockFormOpen(true)}><Plus size={16}/>{mode === "customers" ? "Add customer" : mode === "suppliers" ? "Add supplier" : "Add item"}</button></div></section>
      {mode === "customers" ? <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Customer directory <small>{filteredCustomers.length} records</small></h2><p>Customer profiles can be reused across every enabled sector.</p></div></div>{filteredCustomers.length ? <div className={styles.customerGrid}>{filteredCustomers.map((customer) => <article className={styles.customerCard} key={customer.id}><div className={styles.customerTop}><span>{customer.display_name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span><div><b>{customer.display_name}</b><small>{customer.customer_number}</small></div><button title="Archive customer" onClick={() => void archiveCustomer(customer)}><Archive size={14}/></button></div><div className={styles.customerDetails}>{customer.phone && <a href={`tel:${customer.phone}`}>{customer.phone}</a>}{customer.email && <a href={`mailto:${customer.email}`}>{customer.email}</a>}{customer.tax_identifier && <span>VAT ID · {customer.tax_identifier}</span>}{customer.billing_address && <span>{customer.billing_address}</span>}</div><div className={styles.customerFooter}><small>Added {new Date(customer.created_at).toLocaleDateString("el-GR")}</small><button onClick={() => startEdit(customer)}>Edit profile</button></div></article>)}</div> : <div className={styles.empty}><Users size={22}/><b>No customers yet</b><span>Add a customer once and reuse their details across bookings, table orders and service work.</span></div>}</section>
      : mode === "suppliers" ? <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Supplier directory <small>{filteredSuppliers.length} records</small></h2><p>Vendor contact details stay available to every enabled business sector.</p></div></div>{filteredSuppliers.length ? <div className={styles.customerGrid}>{filteredSuppliers.map((supplier) => <article className={styles.customerCard} key={supplier.id}><div className={styles.customerTop}><span><Building2 size={16}/></span><div><b>{supplier.display_name}</b><small>{supplier.tax_identifier ? `VAT · ${supplier.tax_identifier}` : "Supplier"}</small></div><button title="Archive supplier" onClick={() => void archiveSupplier(supplier)}><Archive size={14}/></button></div><div className={styles.customerDetails}>{supplier.phone && <a href={`tel:${supplier.phone}`}>{supplier.phone}</a>}{supplier.email && <a href={`mailto:${supplier.email}`}>{supplier.email}</a>}{supplier.notes && <span>{supplier.notes}</span>}</div><div className={styles.customerFooter}><small>Added {new Date(supplier.created_at).toLocaleDateString("el-GR")}</small><button onClick={() => startEditSupplier(supplier)}>Edit supplier</button></div></article>)}</div> : <div className={styles.empty}><Building2 size={22}/><b>No suppliers yet</b><span>Add suppliers to prepare the shared purchasing and payables workflows.</span></div>}</section>
      : <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Branch inventory <small>{filteredItems.length} tracked items</small></h2><p>Every stock change is recorded as a permanent ledger movement.</p></div><span className={styles.stockTotal}>Out of stock · {filteredItems.filter((item) => Number(item.on_hand) === 0).length}</span></div>{filteredItems.length ? <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>ITEM</th><th>CATEGORY</th><th>ON HAND</th><th>PRICE</th><th>LAST MOVEMENT</th><th/></tr></thead><tbody>{filteredItems.map((item) => <tr key={item.id}><td><div className={styles.itemName}><b>{item.name}</b><small>{item.sku ?? "No SKU"} · {item.item_type === "ingredient" ? "Ingredient" : "Product"}</small></div></td><td>{item.category ?? "—"}</td><td><strong className={Number(item.on_hand) === 0 ? styles.lowStock : ""}>{Number(item.on_hand).toLocaleString("el-GR", { maximumFractionDigits: 3 })}</strong> <small>{item.unit_of_measure}</small></td><td>{euro(item.unit_price)}</td><td>{item.last_movement_at ? new Date(item.last_movement_at).toLocaleDateString("el-GR") : "No movement"}</td><td><button className={styles.movementButton} onClick={() => { setMovementItem(item); setMovementForm({ movementType: "receipt", quantity: "", direction: "increase", unitCost: item.last_unit_cost ?? "", note: "" }); }}>Stock movement</button></td></tr>)}</tbody></table></div> : <div className={styles.empty}><Package size={22}/><b>No stock items yet</b><span>Create products or ingredients, then record receipts, sales/usage, waste or stock counts.</span></div>}</section>}
      <p className={styles.note}>{remote ? "Data is scoped to the current organization and branch." : "Demo data stays in this browser. Sign in with an authorized workspace to use the tenant database."}</p>
    </div>
    {customerFormOpen && <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && (setCustomerFormOpen(false), setEditingCustomer(null))}><form className={styles.dialog} onSubmit={saveCustomer}><div className={styles.dialogHeader}><div><span className={styles.kicker}>{editingCustomer ? "CUSTOMER RECORD" : "NEW CUSTOMER"}</span><h2>{editingCustomer ? "Edit customer" : "Add customer"}</h2></div><button type="button" onClick={() => { setCustomerFormOpen(false); setEditingCustomer(null); }}><X size={17}/></button></div><label>Name / company<input required maxLength={160} value={customerForm.displayName} onChange={(event) => setCustomerForm({ ...customerForm, displayName: event.target.value })}/></label><div className={styles.formRow}><label>Phone<input value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })}/></label><label>Email<input type="email" value={customerForm.email} onChange={(event) => setCustomerForm({ ...customerForm, email: event.target.value })}/></label></div><div className={styles.formRow}><label>VAT / tax ID<input value={customerForm.taxIdentifier} onChange={(event) => setCustomerForm({ ...customerForm, taxIdentifier: event.target.value })}/></label><label>Billing address<input value={customerForm.billingAddress} onChange={(event) => setCustomerForm({ ...customerForm, billingAddress: event.target.value })}/></label></div><label>Notes<textarea rows={3} value={customerForm.notes} onChange={(event) => setCustomerForm({ ...customerForm, notes: event.target.value })}/></label><button className={styles.primary} disabled={busy}><Check size={15}/>{busy ? "Saving…" : "Save customer"}</button></form></div>}
    {supplierFormOpen && <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && (setSupplierFormOpen(false), setEditingSupplier(null))}><form className={styles.dialog} onSubmit={saveSupplier}><div className={styles.dialogHeader}><div><span className={styles.kicker}>{editingSupplier ? "SUPPLIER RECORD" : "NEW SUPPLIER"}</span><h2>{editingSupplier ? "Edit supplier" : "Add supplier"}</h2></div><button type="button" onClick={() => { setSupplierFormOpen(false); setEditingSupplier(null); }}><X size={17}/></button></div><label>Supplier name / company<input required maxLength={160} value={supplierForm.displayName} onChange={(event) => setSupplierForm({ ...supplierForm, displayName: event.target.value })}/></label><div className={styles.formRow}><label>Phone<input value={supplierForm.phone} onChange={(event) => setSupplierForm({ ...supplierForm, phone: event.target.value })}/></label><label>Email<input type="email" value={supplierForm.email} onChange={(event) => setSupplierForm({ ...supplierForm, email: event.target.value })}/></label></div><label>VAT / tax ID<input value={supplierForm.taxIdentifier} onChange={(event) => setSupplierForm({ ...supplierForm, taxIdentifier: event.target.value })}/></label><label>Notes<textarea rows={3} value={supplierForm.notes} onChange={(event) => setSupplierForm({ ...supplierForm, notes: event.target.value })}/></label><button className={styles.primary} disabled={busy}><Check size={15}/>{busy ? "Saving…" : "Save supplier"}</button></form></div>}
    {stockFormOpen && <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && setStockFormOpen(false)}><form className={styles.dialog} onSubmit={createStockItem}><div className={styles.dialogHeader}><div><span className={styles.kicker}>NEW TRACKED ITEM</span><h2>Add inventory item</h2></div><button type="button" onClick={() => setStockFormOpen(false)}><X size={17}/></button></div><label>Item name<input required value={stockForm.name} onChange={(event) => setStockForm({ ...stockForm, name: event.target.value })}/></label><div className={styles.formRow}><label>Type<select value={stockForm.itemType} onChange={(event) => setStockForm({ ...stockForm, itemType: event.target.value as "product" | "ingredient" })}><option value="product">Product</option><option value="ingredient">Ingredient</option></select></label><label>SKU<input value={stockForm.sku} onChange={(event) => setStockForm({ ...stockForm, sku: event.target.value })}/></label></div><div className={styles.formRow}><label>Category<input value={stockForm.category} onChange={(event) => setStockForm({ ...stockForm, category: event.target.value })}/></label><label>Unit<input required value={stockForm.unitOfMeasure} onChange={(event) => setStockForm({ ...stockForm, unitOfMeasure: event.target.value })}/></label></div><div className={styles.formRow}><label>Selling price (€)<input type="number" min="0" step="0.01" value={stockForm.unitPrice} onChange={(event) => setStockForm({ ...stockForm, unitPrice: event.target.value })}/></label><label>Opening quantity<input type="number" min="0" step="0.001" value={stockForm.openingQuantity} onChange={(event) => setStockForm({ ...stockForm, openingQuantity: event.target.value })}/></label></div><label>Unit cost (€)<input type="number" min="0" step="0.01" value={stockForm.unitCost} onChange={(event) => setStockForm({ ...stockForm, unitCost: event.target.value })}/></label><button className={styles.primary} disabled={busy}><Check size={15}/>{busy ? "Saving…" : "Create inventory item"}</button></form></div>}
    {movementItem && <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && setMovementItem(null)}><form className={styles.dialog} onSubmit={recordMovement}><div className={styles.dialogHeader}><div><span className={styles.kicker}>STOCK LEDGER</span><h2>{movementItem.name}</h2></div><button type="button" onClick={() => setMovementItem(null)}><X size={17}/></button></div><div className={styles.currentBalance}>Current on hand <b>{Number(movementItem.on_hand).toLocaleString("el-GR", { maximumFractionDigits: 3 })} {movementItem.unit_of_measure}</b></div><label>Movement type<select value={movementForm.movementType} onChange={(event) => setMovementForm({ ...movementForm, movementType: event.target.value as Movement })}>{Object.entries(movementLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>{movementForm.movementType === "adjustment" && <label>Count adjustment<select value={movementForm.direction} onChange={(event) => setMovementForm({ ...movementForm, direction: event.target.value as "increase" | "decrease" })}><option value="increase">Increase stock</option><option value="decrease">Decrease stock</option></select></label>}<div className={styles.formRow}><label>Quantity<input required type="number" min="0.001" step="0.001" value={movementForm.quantity} onChange={(event) => setMovementForm({ ...movementForm, quantity: event.target.value })}/></label><label>Unit cost (€)<input type="number" min="0" step="0.01" value={movementForm.unitCost} onChange={(event) => setMovementForm({ ...movementForm, unitCost: event.target.value })}/></label></div><label>Note<input value={movementForm.note} onChange={(event) => setMovementForm({ ...movementForm, note: event.target.value })}/></label><div className={styles.movementPreview}><span>Projected stock</span><b>{(Number(movementItem.on_hand) + (movementForm.movementType === "adjustment" ? (movementForm.direction === "increase" ? 1 : -1) : ["receipt", "transfer_in", "return"].includes(movementForm.movementType) ? 1 : -1) * Number(movementForm.quantity || 0)).toLocaleString("el-GR", { maximumFractionDigits: 3 })} {movementItem.unit_of_measure}</b></div><button className={styles.primary} disabled={busy}><Check size={15}/>{busy ? "Saving…" : "Record movement"}</button></form></div>}
    {notice && <div className={styles.toast}>{notice}<button onClick={() => setNotice("")}>×</button></div>}
  </main>;
}
