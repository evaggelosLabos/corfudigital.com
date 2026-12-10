"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarClock, Check, ClipboardList, MapPin, Plus, Search, UserRound, X } from "lucide-react";
import { nextAppointmentStatus, nextWorkOrderStatus, type BusinessSector } from "@repo/erp-core";
import styles from "./BusinessOperations.module.css";

type Kind = "work_order" | "appointment";
type SharedBusinessSector = Exclude<BusinessSector, "transfers" | "hospitality">;
type WorkOrder = {
  id: string; reference: string; customer_name: string; title: string; description?: string | null;
  location?: string | null; assigned_to?: string | null; priority: "low" | "normal" | "high" | "urgent";
  status: "open" | "scheduled" | "in_progress" | "completed" | "cancelled";
  scheduled_at?: string | null; due_at?: string | null; quoted_total?: string | null; created_at: string;
};
type Appointment = {
  id: string; reference: string; customer_name: string; title: string; location?: string | null;
  assigned_to?: string | null; starts_at: string; ends_at: string;
  status: "booked" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show"; notes?: string | null;
};
type Operations = { workOrders: WorkOrder[]; appointments: Appointment[] };

const localKey = (sector: SharedBusinessSector) => `corfu-digital-erp-operations-${sector}-v1`;
const labels: Record<string, string> = {
  open: "Open", scheduled: "Scheduled", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled",
  booked: "Booked", confirmed: "Confirmed", checked_in: "Checked in", no_show: "No show",
  low: "Low", normal: "Normal", high: "High", urgent: "Urgent",
};
const euro = new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" });
const dateTime = (value: string | null | undefined) => value ? new Intl.DateTimeFormat("el-GR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Not scheduled";
const inputDateTime = (date: Date) => { const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return shifted.toISOString().slice(0, 16); };

export function BusinessOperations({ onBack, sector = "business", initialKind = "work_order" }: { onBack: () => void; sector?: SharedBusinessSector; initialKind?: Kind }) {
  const [records, setRecords] = useState<Operations>({ workOrders: [], appointments: [] });
  const [remote, setRemote] = useState(false);
  const [kind, setKind] = useState<Kind>(initialKind);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = new Date();
  const [form, setForm] = useState({ customerName: "", title: "", details: "", location: "", assignedTo: "", priority: "normal" as WorkOrder["priority"], scheduledAt: inputDateTime(now), dueAt: "", startsAt: inputDateTime(now), endsAt: inputDateTime(new Date(now.getTime() + 60 * 60 * 1000)) });
  const operationsUrl = `/api/operations?sector=${encodeURIComponent(sector)}`;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await apiFetch(operationsUrl, { cache: "no-store" });
        if (!response.ok) throw new Error("local demo mode");
        const data = await response.json() as Operations;
        if (!active) return;
        setRecords(data); setRemote(true);
      } catch {
        try { const saved = window.localStorage.getItem(localKey(sector)); if (active && saved) setRecords(JSON.parse(saved) as Operations); }
        catch { /* start with an empty local workspace */ }
      }
    })();
    return () => { active = false; };
  }, [operationsUrl, sector]);

  const visible = useMemo(() => {
    const list = kind === "work_order" ? records.workOrders : records.appointments;
    return list.filter((item) => `${item.reference} ${item.customer_name} ${item.title} ${item.location ?? ""} ${item.assigned_to ?? ""} ${item.status}`.toLowerCase().includes(query.toLowerCase()));
  }, [kind, query, records]);
  const notify = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 3000); };
  const refresh = async () => {
    const response = await apiFetch(operationsUrl, { cache: "no-store" });
    const data = await response.json() as Operations & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Operations could not be refreshed.");
    setRecords(data);
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true);
    try {
      const payload = kind === "work_order"
        ? { kind, sector, customerName: form.customerName, title: form.title, details: form.details, location: form.location, assignedTo: form.assignedTo, priority: form.priority, scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null, dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null }
        : { kind, sector, customerName: form.customerName, title: form.title, details: form.details, location: form.location, assignedTo: form.assignedTo, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() };
      if (remote) {
        const response = await apiFetch("/api/operations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error ?? "The operation could not be saved.");
        await refresh();
      } else {
        const createdAt = new Date().toISOString();
        const reference = `LOCAL-${kind === "work_order" ? "WO" : "AP"}-${String((kind === "work_order" ? records.workOrders.length : records.appointments.length) + 1).padStart(4, "0")}`;
        const next: Operations = kind === "work_order"
          ? { ...records, workOrders: [{ id: `local-${Date.now()}`, reference, customer_name: form.customerName.trim(), title: form.title.trim(), description: form.details.trim() || null, location: form.location.trim() || null, assigned_to: form.assignedTo.trim() || null, priority: form.priority, status: form.scheduledAt ? "scheduled" : "open", scheduled_at: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null, due_at: form.dueAt ? new Date(form.dueAt).toISOString() : null, created_at: createdAt }, ...records.workOrders] }
          : { ...records, appointments: [{ id: `local-${Date.now()}`, reference, customer_name: form.customerName.trim(), title: form.title.trim(), notes: form.details.trim() || null, location: form.location.trim() || null, assigned_to: form.assignedTo.trim() || null, starts_at: new Date(form.startsAt).toISOString(), ends_at: new Date(form.endsAt).toISOString(), status: "booked", ...{ created_at: createdAt } }, ...records.appointments] };
        setRecords(next); window.localStorage.setItem(localKey(sector), JSON.stringify(next));
      }
      setModal(false); setForm({ customerName: "", title: "", details: "", location: "", assignedTo: "", priority: "normal", scheduledAt: inputDateTime(new Date()), dueAt: "", startsAt: inputDateTime(new Date()), endsAt: inputDateTime(new Date(Date.now() + 60 * 60 * 1000)) });
      notify(kind === "work_order" ? "Work order added." : "Appointment booked.");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save this operation."); }
    finally { setBusy(false); }
  };
  const advance = async (item: WorkOrder | Appointment) => {
    const nextStatus = kind === "work_order" ? nextWorkOrderStatus((item as WorkOrder).status) : nextAppointmentStatus((item as Appointment).status);
    if (!nextStatus) return;
    try {
      if (remote) {
        const response = await apiFetch(`/api/operations/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, sector, status: nextStatus }) });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Status could not be updated.");
        await refresh();
      } else {
        const next: Operations = kind === "work_order"
          ? { ...records, workOrders: records.workOrders.map((row) => row.id === item.id ? { ...row, status: nextStatus as WorkOrder["status"] } : row) }
          : { ...records, appointments: records.appointments.map((row) => row.id === item.id ? { ...row, status: nextStatus as Appointment["status"] } : row) };
        setRecords(next); window.localStorage.setItem(localKey(sector), JSON.stringify(next));
      }
      notify(`Status changed to ${labels[nextStatus]}.`);
    } catch (error) { notify(error instanceof Error ? error.message : "Status could not be updated."); }
  };

  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to business workspace"><ArrowLeft size={17}/></button><span className={styles.logo}><ClipboardList size={17}/></span><div><b>Business operations</b><small>Work orders & appointments</small></div><span className={styles.live}>{remote ? "SHARED WORKSPACE" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.heading}><div><span className={styles.kicker}>SERVICE WORKSPACE</span><h1>Keep work moving.</h1><p>Schedule jobs, coordinate field teams and keep client appointments in one shared flow.</p></div><button className={styles.primary} onClick={() => setModal(true)}><Plus size={15}/>{kind === "work_order" ? "New work order" : "Book appointment"}</button></section>
      <section className={styles.metrics}><article><small>OPEN WORK</small><b>{records.workOrders.filter((item) => ["open", "scheduled", "in_progress"].includes(item.status)).length}</b><span>work orders in progress</span></article><article><small>APPOINTMENTS</small><b>{records.appointments.length}</b><span>scheduled in this workspace</span></article><article><small>TEAM ASSIGNED</small><b>{new Set([...records.workOrders, ...records.appointments].map((item) => item.assigned_to).filter(Boolean)).size}</b><span>different team members</span></article></section>
      <section className={styles.panel}>
        <div className={styles.toolbar}><div className={styles.tabs}><button className={kind === "work_order" ? styles.selected : ""} onClick={() => setKind("work_order")}><ClipboardList size={14}/>Work orders <span>{records.workOrders.length}</span></button><button className={kind === "appointment" ? styles.selected : ""} onClick={() => setKind("appointment")}><CalendarClock size={14}/>Appointments <span>{records.appointments.length}</span></button></div><label className={styles.search}><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search client, job, team…"/></label></div>
        <div className={styles.tableWrap}><table><thead><tr><th>REFERENCE / CLIENT</th><th>WORK</th><th>{kind === "work_order" ? "SCHEDULE / PRIORITY" : "APPOINTMENT TIME"}</th><th>ASSIGNED TO</th><th>STATUS</th><th/></tr></thead><tbody>{visible.map((item) => {
          const work = kind === "work_order" ? item as WorkOrder : null;
          const appointment = kind === "appointment" ? item as Appointment : null;
          const next = work ? nextWorkOrderStatus(work.status) : appointment ? nextAppointmentStatus(appointment.status) : null;
          return <tr key={item.id}><td><b>{item.reference}</b><small>{item.customer_name}</small></td><td><b>{item.title}</b><small>{item.location || (work?.description ?? appointment?.notes) || "No extra details"}</small></td><td><b>{work ? dateTime(work.scheduled_at) : dateTime(appointment?.starts_at)}</b><small>{work ? `Priority · ${labels[work.priority]}` : appointment ? `Until ${new Intl.DateTimeFormat("el-GR", { timeStyle: "short" }).format(new Date(appointment.ends_at))}` : ""}</small></td><td><span className={styles.assignee}><UserRound size={13}/>{item.assigned_to || "Unassigned"}</span></td><td><span className={`${styles.status} ${styles[`status_${item.status}`] ?? ""}`}>{labels[item.status] ?? item.status}</span></td><td>{next && <button className={styles.advance} onClick={() => void advance(item)}><Check size={13}/>{labels[next]}</button>}</td></tr>;
        })}</tbody></table>{visible.length === 0 && <div className={styles.empty}><CalendarClock size={22}/><b>No {kind === "work_order" ? "work orders" : "appointments"} yet</b><span>Create the first record to start a shared service history for your clients.</span></div>}</div>
      </section>
      <p className={styles.note}>Work orders and appointments are shared across field service, professional services and other service businesses. No accounting or tax document is issued here.</p>
    </div>
    {modal && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(false); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="operation-title"><div className={styles.dialogHeader}><div><span className={styles.kicker}>{kind === "work_order" ? "SERVICE DELIVERY" : "CLIENT SCHEDULE"}</span><h2 id="operation-title">{kind === "work_order" ? "Create work order" : "Book an appointment"}</h2></div><button onClick={() => setModal(false)} aria-label="Close"><X size={17}/></button></div><form onSubmit={save}>
      <label>Client name<input autoFocus required maxLength={200} value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} placeholder="Company or contact"/></label>
      <label>{kind === "work_order" ? "Job title" : "Appointment"}<input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder={kind === "work_order" ? "e.g. AC maintenance" : "e.g. Project review"}/></label>
      <div className={styles.formRow}><label>Assigned to<input maxLength={160} value={form.assignedTo} onChange={(event) => setForm({ ...form, assignedTo: event.target.value })} placeholder="Team member"/></label><label>Location<input maxLength={300} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Office or service address"/></label></div>
      {kind === "work_order" ? <div className={styles.formRow}><label>Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as WorkOrder["priority"] })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label><label>Scheduled for<input type="datetime-local" value={form.scheduledAt} onChange={(event) => setForm({ ...form, scheduledAt: event.target.value })}/></label></div> : <div className={styles.formRow}><label>Starts<input required type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })}/></label><label>Ends<input required type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })}/></label></div>}
      {kind === "work_order" && <label>Due by (optional)<input type="datetime-local" value={form.dueAt} onChange={(event) => setForm({ ...form, dueAt: event.target.value })}/></label>}
      <label>Notes<textarea rows={3} maxLength={4000} value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} placeholder="Instructions, scope or client notes"/></label>
      <div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={() => setModal(false)}>Cancel</button><button className={styles.primary} disabled={busy}><Check size={14}/>{busy ? "Saving…" : kind === "work_order" ? "Create work order" : "Confirm appointment"}</button></div>
    </form></section></div>}
    {notice && <div className={styles.toast}><Check size={14}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={13}/></button></div>}
  </main>;
}
