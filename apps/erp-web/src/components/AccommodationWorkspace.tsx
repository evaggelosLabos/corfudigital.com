"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, BedDouble, CalendarDays, Check, ChevronRight, CircleAlert, ClipboardCheck, DoorOpen, House, Plus, Search, Sparkles, Users, X } from "lucide-react";
import styles from "./AccommodationWorkspace.module.css";

type Tab = "stays" | "rooms" | "housekeeping";
type StayStatus = "inquiry" | "confirmed" | "checked_in" | "checked_out" | "cancelled" | "no_show";
type HousekeepingStatus = "ready" | "dirty" | "cleaning" | "inspected";
type OperationalStatus = "active" | "maintenance" | "blocked";
type Room = {
  id: string; unit_code: string; name: string; unit_type: string; capacity_adults: number; capacity_children: number;
  floor_label: string | null; nightly_rate: number | string; currency: string; operational_status: OperationalStatus;
  housekeeping_status: HousekeepingStatus; is_active: boolean;
};
type Stay = {
  id: string; stay_number: string; unit_id: string | null; unit_code: string | null; guest_name: string; guest_phone: string | null;
  guest_email: string | null; check_in_date: string; check_out_date: string; adults: number; children: number; status: StayStatus;
  booking_source: string; nightly_rate: number | string; total_amount: number | string | null; currency: string; notes: string | null;
};
type Data = { units: Room[]; stays: Stay[] };
const localKey = "corfu-digital-erp-accommodation-v1";
const emptyData: Data = { units: [], stays: [] };
const statusLabel: Record<StayStatus, string> = { inquiry: "Inquiry", confirmed: "Confirmed", checked_in: "Checked in", checked_out: "Checked out", cancelled: "Cancelled", no_show: "No show" };
const roomStatusLabel: Record<HousekeepingStatus, string> = { ready: "Ready", dirty: "Dirty", cleaning: "Cleaning", inspected: "Inspected" };
const operationalLabel: Record<OperationalStatus, string> = { active: "In service", maintenance: "Maintenance", blocked: "Blocked" };
const nextHousekeeping: Record<HousekeepingStatus, HousekeepingStatus | null> = { dirty: "cleaning", cleaning: "inspected", inspected: "ready", ready: "dirty" };
const transitionLabel: Record<HousekeepingStatus, string> = { dirty: "Start cleaning", cleaning: "Mark inspected", inspected: "Mark ready", ready: "Mark dirty" };
const euro = new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" });
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const today = () => localDate(new Date());
const tomorrow = () => { const date = new Date(); date.setDate(date.getDate() + 1); return localDate(date); };
const dateLabel = (value: string) => new Intl.DateTimeFormat("el-GR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
const nightsBetween = (start: string, end: string) => Math.max(0, Math.round((Date.parse(`${end.slice(0, 10)}T00:00:00Z`) - Date.parse(`${start.slice(0, 10)}T00:00:00Z`)) / 86400000));
const roomTypeLabel: Record<string, string> = { room: "Room", suite: "Suite", apartment: "Apartment", villa: "Villa", bed: "Bed" };
const isBlocking = (status: StayStatus) => status === "confirmed" || status === "checked_in";

export function AccommodationWorkspace({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<Data>(emptyData);
  const [remote, setRemote] = useState(false);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("stays");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"stay" | "room" | null>(null);
  const [dateRange, setDateRange] = useState({ checkIn: today(), checkOut: tomorrow() });
  const [stayForm, setStayForm] = useState({ guestName: "", guestPhone: "", guestEmail: "", checkInDate: today(), checkOutDate: tomorrow(), adults: "2", children: "0", unitId: "", bookingSource: "direct", nightlyRate: "", notes: "", status: "confirmed" as "inquiry" | "confirmed" });
  const [roomForm, setRoomForm] = useState({ code: "", name: "", unitType: "room", capacityAdults: "2", capacityChildren: "0", floor: "", nightlyRate: "" });

  const load = async () => {
    const response = await apiFetch("/api/accommodation", { cache: "no-store" });
    if (!response.ok) throw new Error("local demo mode");
    const result = await response.json() as Data;
    setData(result); setRemote(true); setReady(true);
  };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await apiFetch("/api/accommodation", { cache: "no-store" });
        if (!response.ok) throw new Error("local demo mode");
        const result = await response.json() as Data;
        if (active) { setData(result); setRemote(true); setReady(true); }
      } catch {
        try { const saved = window.localStorage.getItem(localKey); if (active && saved) setData(JSON.parse(saved) as Data); }
        catch { /* start with an empty local preview */ }
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const availableUnits = useMemo(() => data.units.filter((unit) => {
    if (!unit.is_active || unit.operational_status !== "active") return false;
    return !data.stays.some((stay) => stay.unit_id === unit.id && isBlocking(stay.status) && stay.check_in_date < dateRange.checkOut && stay.check_out_date > dateRange.checkIn);
  }), [data, dateRange]);
  const stayAvailableUnits = useMemo(() => data.units.filter((unit) => {
    if (!unit.is_active || unit.operational_status !== "active") return false;
    if (Number(stayForm.adults) > Number(unit.capacity_adults) || Number(stayForm.children) > Number(unit.capacity_children)) return false;
    return !data.stays.some((stay) => stay.unit_id === unit.id && isBlocking(stay.status) && stay.check_in_date < stayForm.checkOutDate && stay.check_out_date > stayForm.checkInDate);
  }), [data, stayForm.adults, stayForm.children, stayForm.checkInDate, stayForm.checkOutDate]);
  const stayRows = useMemo(() => [...data.stays].filter((stay) => `${stay.stay_number} ${stay.guest_name} ${stay.unit_code ?? ""} ${stay.status} ${stay.booking_source}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => a.check_in_date.localeCompare(b.check_in_date)), [data.stays, query]);
  const roomRows = useMemo(() => data.units.filter((unit) => `${unit.unit_code} ${unit.name} ${unit.unit_type} ${unit.floor_label ?? ""} ${unit.housekeeping_status} ${unit.operational_status}`.toLowerCase().includes(query.toLowerCase())), [data.units, query]);
  const occupancy = data.stays.filter((stay) => stay.status === "checked_in").length;
  const arrivals = data.stays.filter((stay) => stay.check_in_date === today() && ["confirmed", "inquiry"].includes(stay.status)).length;
  const departures = data.stays.filter((stay) => stay.check_out_date === today() && stay.status === "checked_in").length;
  const housekeepingDue = data.units.filter((unit) => ["dirty", "cleaning", "inspected"].includes(unit.housekeeping_status)).length;
  const notify = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 3200); };
  const persistLocal = (next: Data) => { setData(next); window.localStorage.setItem(localKey, JSON.stringify(next)); };
  const mutate = async (id: string, payload: Record<string, unknown>, kind: "stay" | "unit") => {
    if (remote) {
      const response = await apiFetch(`/api/accommodation/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, kind }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "The update could not be saved.");
      await load();
    } else if (kind === "stay") {
      const current = data.stays.find((stay) => stay.id === id);
      const nextUnitId = "unitId" in payload ? payload.unitId as string | null : current?.unit_id ?? null;
      persistLocal({
        ...data,
        stays: data.stays.map((stay) => stay.id === id ? {
          ...stay,
          ...(typeof payload.status === "string" ? { status: payload.status as StayStatus } : {}),
          ...( "unitId" in payload ? { unit_id: nextUnitId, unit_code: nextUnitId ? data.units.find((unit) => unit.id === nextUnitId)?.unit_code ?? null : null } : {}),
        } : stay),
        units: data.units.map((unit) => current?.status === "checked_in" && payload.status === "checked_out" && unit.id === current.unit_id ? { ...unit, housekeeping_status: "dirty" } : unit),
      });
    } else {
      persistLocal({ ...data, units: data.units.map((unit) => unit.id === id ? {
        ...unit,
        ...(typeof payload.housekeepingStatus === "string" ? { housekeeping_status: payload.housekeepingStatus as HousekeepingStatus } : {}),
        ...(typeof payload.operationalStatus === "string" ? { operational_status: payload.operationalStatus as OperationalStatus } : {}),
      } : unit) });
    }
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!modal) return; setBusy(true);
    try {
      const isStay = modal === "stay";
      const payload = isStay
        ? { kind: "stay", guestName: stayForm.guestName.trim(), guestPhone: stayForm.guestPhone.trim() || null, guestEmail: stayForm.guestEmail.trim() || null, checkInDate: stayForm.checkInDate, checkOutDate: stayForm.checkOutDate, adults: Number(stayForm.adults), children: Number(stayForm.children), unitId: stayForm.unitId || null, bookingSource: stayForm.bookingSource, nightlyRate: stayForm.nightlyRate === "" ? 0 : Number(stayForm.nightlyRate), notes: stayForm.notes.trim() || null, status: stayForm.status }
        : { kind: "unit", code: roomForm.code.trim(), name: roomForm.name.trim(), unitType: roomForm.unitType, capacityAdults: Number(roomForm.capacityAdults), capacityChildren: Number(roomForm.capacityChildren), floor: roomForm.floor.trim() || null, nightlyRate: roomForm.nightlyRate === "" ? 0 : Number(roomForm.nightlyRate) };
      if (remote) {
        const response = await apiFetch("/api/accommodation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error ?? "The record could not be saved.");
        await load();
      } else if (isStay) {
        if (stayForm.checkOutDate <= stayForm.checkInDate) throw new Error("Check-out must be after check-in.");
        const unit = data.units.find((item) => item.id === stayForm.unitId);
        if (unit && (Number(stayForm.adults) > Number(unit.capacity_adults) || Number(stayForm.children) > Number(unit.capacity_children))) throw new Error("The selected room does not have enough capacity.");
        if (unit && stayForm.status === "confirmed" && data.stays.some((stay) => stay.unit_id === unit.id && isBlocking(stay.status) && stay.check_in_date < stayForm.checkOutDate && stay.check_out_date > stayForm.checkInDate)) throw new Error("This room is already booked for those dates.");
        const nights = nightsBetween(stayForm.checkInDate, stayForm.checkOutDate);
        const rate = stayForm.nightlyRate === "" ? Number(unit?.nightly_rate ?? 0) : Number(stayForm.nightlyRate);
        const stay: Stay = { id: `local-${Date.now()}`, stay_number: `LOCAL-ST-${String(data.stays.length + 1).padStart(4, "0")}`, unit_id: unit?.id ?? null, unit_code: unit?.unit_code ?? null, guest_name: stayForm.guestName.trim(), guest_phone: stayForm.guestPhone.trim() || null, guest_email: stayForm.guestEmail.trim() || null, check_in_date: stayForm.checkInDate, check_out_date: stayForm.checkOutDate, adults: Number(stayForm.adults), children: Number(stayForm.children), status: stayForm.status, booking_source: stayForm.bookingSource, nightly_rate: rate, total_amount: rate * nights, currency: "EUR", notes: stayForm.notes.trim() || null };
        persistLocal({ ...data, stays: [stay, ...data.stays] });
      } else {
        const unit: Room = { id: `local-${Date.now()}`, unit_code: roomForm.code.trim().toUpperCase(), name: roomForm.name.trim(), unit_type: roomForm.unitType, capacity_adults: Number(roomForm.capacityAdults), capacity_children: Number(roomForm.capacityChildren), floor_label: roomForm.floor.trim() || null, nightly_rate: Number(roomForm.nightlyRate || 0), currency: "EUR", operational_status: "active", housekeeping_status: "ready", is_active: true };
        if (data.units.some((item) => item.unit_code.toLowerCase() === unit.unit_code.toLowerCase())) throw new Error("That room code is already in use.");
        persistLocal({ ...data, units: [...data.units, unit] });
      }
      setModal(null); notify(isStay ? "Stay saved." : "Room added.");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save this record."); }
    finally { setBusy(false); }
  };
  const updateStay = async (stay: Stay, payload: Record<string, unknown>, success: string) => { try { await mutate(stay.id, payload, "stay"); notify(success); } catch (error) { notify(error instanceof Error ? error.message : "Stay could not be updated."); } };
  const updateRoom = async (room: Room, payload: Record<string, unknown>, success: string) => { try { await mutate(room.id, payload, "unit"); notify(success); } catch (error) { notify(error instanceof Error ? error.message : "Room could not be updated."); } };

  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to business workspace"><ArrowLeft size={17}/></button><span className={styles.logo}><House size={17}/></span><div><b>Accommodation</b><small>Rooms, stays & housekeeping</small></div><span className={styles.live}>{remote ? "SHARED WORKSPACE" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.heading}><div><span className={styles.kicker}>PROPERTY OPERATIONS</span><h1>Every stay, in one place.</h1><p>Manage room availability, guest arrivals and housekeeping from a single branch workspace.</p></div><div className={styles.actions}><button className={styles.secondary} onClick={() => { setTab("rooms"); setModal("room"); }}><Plus size={15}/>Add room</button><button className={styles.primary} onClick={() => setModal("stay")}><Plus size={15}/>New stay</button></div></section>
      <section className={styles.metrics}><article><small>ROOMS</small><b>{data.units.filter((unit) => unit.is_active).length}</b><span>active accommodation units</span></article><article><small>IN HOUSE</small><b>{occupancy}</b><span>currently checked in</span></article><article><small>ARRIVALS · DEPARTURES</small><b>{arrivals} · {departures}</b><span>scheduled for today</span></article><article><small>HOUSEKEEPING</small><b>{housekeepingDue}</b><span>rooms needing attention</span></article></section>
      <section className={styles.panel}>
        <div className={styles.toolbar}><div className={styles.tabs}><button className={tab === "stays" ? styles.selected : ""} onClick={() => setTab("stays")}><CalendarDays size={14}/>Stays <span>{data.stays.length}</span></button><button className={tab === "rooms" ? styles.selected : ""} onClick={() => setTab("rooms")}><BedDouble size={14}/>Rooms <span>{data.units.length}</span></button><button className={tab === "housekeeping" ? styles.selected : ""} onClick={() => setTab("housekeeping")}><ClipboardCheck size={14}/>Housekeeping <span>{housekeepingDue}</span></button></div>{tab === "rooms" && <div className={styles.dateRange}><label>Available from<input type="date" value={dateRange.checkIn} onChange={(event) => setDateRange({ ...dateRange, checkIn: event.target.value })}/></label><label>Until<input type="date" min={dateRange.checkIn} value={dateRange.checkOut} onChange={(event) => setDateRange({ ...dateRange, checkOut: event.target.value })}/></label></div>}<label className={styles.search}><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tab === "stays" ? "Search guest, room, reference…" : "Search room, floor, status…"}/></label></div>
        {tab === "stays" && <div className={styles.tableWrap}><table><thead><tr><th>REFERENCE / GUEST</th><th>ROOM</th><th>ARRIVAL → DEPARTURE</th><th>PARTY</th><th>ESTIMATED TOTAL</th><th>STATUS / ACTION</th></tr></thead><tbody>{stayRows.map((stay) => <tr key={stay.id}><td><b>{stay.stay_number}</b><small>{stay.guest_name}{stay.guest_phone ? ` · ${stay.guest_phone}` : ""}</small></td><td><b>{stay.unit_code ?? "Unassigned"}</b><small>{stay.booking_source.replaceAll("_", " ")}</small></td><td><b>{dateLabel(stay.check_in_date)} → {dateLabel(stay.check_out_date)}</b><small>{nightsBetween(stay.check_in_date, stay.check_out_date)} nights</small></td><td><span className={styles.party}><Users size={13}/>{stay.adults}{stay.children ? ` + ${stay.children}` : ""}</span></td><td><b>{euro.format(Number(stay.total_amount ?? Number(stay.nightly_rate) * nightsBetween(stay.check_in_date, stay.check_out_date)))}</b><small>Stay estimate · not a tax document</small></td><td><span className={`${styles.status} ${styles[`status_${stay.status}`] ?? ""}`}>{statusLabel[stay.status]}</span><div className={styles.rowActions}>{stay.status === "confirmed" && <button className={styles.action} onClick={() => void updateStay(stay, { status: "checked_in" }, "Guest checked in.")}>Check in <ChevronRight size={12}/></button>}{stay.status === "checked_in" && <button className={styles.action} onClick={() => void updateStay(stay, { status: "checked_out" }, "Guest checked out. Room marked dirty.")}>Check out <ChevronRight size={12}/></button>}{stay.status === "inquiry" && <button className={styles.action} onClick={() => void updateStay(stay, { status: "confirmed" }, "Stay confirmed.")}>Confirm</button>}{["confirmed", "inquiry"].includes(stay.status) && <select aria-label={`Assign room for ${stay.guest_name}`} value={stay.unit_id ?? ""} onChange={(event) => void updateStay(stay, { unitId: event.target.value || null }, "Room assignment updated.")}><option value="">Assign room</option>{data.units.filter((unit) => unit.is_active && unit.operational_status === "active" && Number(stay.adults) <= Number(unit.capacity_adults) && Number(stay.children) <= Number(unit.capacity_children) && !data.stays.some((other) => other.id !== stay.id && other.unit_id === unit.id && isBlocking(other.status) && other.check_in_date < stay.check_out_date && other.check_out_date > stay.check_in_date)).map((unit) => <option key={unit.id} value={unit.id}>{unit.unit_code} · {unit.name}</option>)}</select>}</div></td></tr>)}</tbody></table>{stayRows.length === 0 && <Empty icon={<CalendarDays size={22}/>} title={ready ? "No stays yet" : "Loading stays…"} text="Create the first booking to start tracking arrivals, room assignments and guest status."/>}</div>}
        {tab === "rooms" && <div className={styles.roomGrid}>{roomRows.map((room) => <RoomCard key={room.id} room={room} available={availableUnits.some((item) => item.id === room.id)} onHousekeeping={(status) => void updateRoom(room, { housekeepingStatus: status }, `Room ${room.unit_code} · ${roomStatusLabel[status]}.`)} onOperational={(status) => void updateRoom(room, { operationalStatus: status }, `Room ${room.unit_code} · ${operationalLabel[status]}.`)}/>) }{roomRows.length === 0 && <Empty icon={<BedDouble size={22}/>} title={ready ? "No rooms configured" : "Loading rooms…"} text="Add rooms or accommodation units before creating assigned stays."/>}</div>}
        {tab === "housekeeping" && <div className={styles.housekeeping}>{data.units.filter((unit) => ["dirty", "cleaning", "inspected"].includes(unit.housekeeping_status)).filter((unit) => `${unit.unit_code} ${unit.name} ${unit.floor_label ?? ""} ${unit.housekeeping_status}`.toLowerCase().includes(query.toLowerCase())).map((room) => <article key={room.id}><div className={styles.houseIcon}><Sparkles size={16}/></div><div className={styles.houseMain}><div><b>{room.unit_code} · {room.name}</b><small>{room.floor_label || "No floor set"} · {roomTypeLabel[room.unit_type] ?? room.unit_type}</small></div><span className={`${styles.status} ${styles[`house_${room.housekeeping_status}`]}`}>{roomStatusLabel[room.housekeeping_status]}</span></div><div className={styles.houseAction}><button className={styles.action} disabled={!room.is_active || room.operational_status !== "active"} onClick={() => { const next = nextHousekeeping[room.housekeeping_status]; if (next) void updateRoom(room, { housekeepingStatus: next }, `Room ${room.unit_code} · ${roomStatusLabel[next]}.`); }}>{transitionLabel[room.housekeeping_status]} <ChevronRight size={13}/></button></div></article>)}{housekeepingDue === 0 && <Empty icon={<ClipboardCheck size={22}/>} title="All rooms are ready" text="Rooms marked dirty after check-out will appear here with the next housekeeping step."/>}</div>}
      </section>
      <p className={styles.note}><CircleAlert size={14}/> Stay totals are operational estimates. This workspace does not issue invoices, fiscal receipts or myDATA documents.</p>
      <p className={styles.foot}>{remote ? "Records are saved to the selected branch." : "LOCAL DEMO · Records are saved in this browser only and are not shared with a team."}</p>
    </div>
    {modal && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setModal(null); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="accommodation-dialog-title"><div className={styles.dialogHeader}><div><span className={styles.kicker}>{modal === "stay" ? "GUEST RESERVATION" : "ROOM INVENTORY"}</span><h2 id="accommodation-dialog-title">{modal === "stay" ? "Create a stay" : "Add accommodation unit"}</h2></div><button onClick={() => setModal(null)} aria-label="Close"><X size={17}/></button></div><form onSubmit={save}>
      {modal === "stay" ? <><label>Guest name<input autoFocus required maxLength={200} value={stayForm.guestName} onChange={(event) => setStayForm({ ...stayForm, guestName: event.target.value })} placeholder="Full name"/></label><div className={styles.formRow}><label>Phone<input maxLength={60} value={stayForm.guestPhone} onChange={(event) => setStayForm({ ...stayForm, guestPhone: event.target.value })} placeholder="Optional"/></label><label>Email<input type="email" maxLength={254} value={stayForm.guestEmail} onChange={(event) => setStayForm({ ...stayForm, guestEmail: event.target.value })} placeholder="Optional"/></label></div><div className={styles.formRow}><label>Check-in<input required type="date" value={stayForm.checkInDate} onChange={(event) => setStayForm({ ...stayForm, checkInDate: event.target.value })}/></label><label>Check-out<input required type="date" min={stayForm.checkInDate} value={stayForm.checkOutDate} onChange={(event) => setStayForm({ ...stayForm, checkOutDate: event.target.value })}/></label></div><div className={styles.formRow}><label>Adults<input required type="number" min="1" max="100" value={stayForm.adults} onChange={(event) => setStayForm({ ...stayForm, adults: event.target.value })}/></label><label>Children<input required type="number" min="0" max="100" value={stayForm.children} onChange={(event) => setStayForm({ ...stayForm, children: event.target.value })}/></label></div><div className={styles.formRow}><label>Room (optional)<select value={stayForm.unitId} onChange={(event) => setStayForm({ ...stayForm, unitId: event.target.value })}><option value="">Assign later</option>{stayAvailableUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.unit_code} · {unit.name} · max {unit.capacity_adults} adults</option>)}</select></label><label>Booking status<select value={stayForm.status} onChange={(event) => setStayForm({ ...stayForm, status: event.target.value as "inquiry" | "confirmed" })}><option value="confirmed">Confirmed</option><option value="inquiry">Inquiry</option></select></label></div><div className={styles.formRow}><label>Booking source<select value={stayForm.bookingSource} onChange={(event) => setStayForm({ ...stayForm, bookingSource: event.target.value })}><option value="direct">Direct</option><option value="phone">Phone</option><option value="ota">Online travel agency</option><option value="walk_in">Walk-in</option><option value="other">Other</option></select></label><label>Nightly rate (€)<input type="number" min="0" step="0.01" value={stayForm.nightlyRate} onChange={(event) => setStayForm({ ...stayForm, nightlyRate: event.target.value })} placeholder={stayForm.unitId ? String(data.units.find((unit) => unit.id === stayForm.unitId)?.nightly_rate ?? 0) : "0.00"}/></label></div><label>Notes<textarea rows={3} maxLength={4000} value={stayForm.notes} onChange={(event) => setStayForm({ ...stayForm, notes: event.target.value })} placeholder="Guest requests or internal notes"/></label><div className={styles.formHint}><Users size={14}/> Available units are filtered for these dates. The server checks room capacity and booking conflicts when you save.</div></> : <><div className={styles.formRow}><label>Room code<input autoFocus required maxLength={32} value={roomForm.code} onChange={(event) => setRoomForm({ ...roomForm, code: event.target.value })} placeholder="e.g. A101"/></label><label>Display name<input required maxLength={120} value={roomForm.name} onChange={(event) => setRoomForm({ ...roomForm, name: event.target.value })} placeholder="Garden suite"/></label></div><div className={styles.formRow}><label>Unit type<select value={roomForm.unitType} onChange={(event) => setRoomForm({ ...roomForm, unitType: event.target.value })}><option value="room">Room</option><option value="suite">Suite</option><option value="apartment">Apartment</option><option value="villa">Villa</option><option value="bed">Bed</option></select></label><label>Floor / area<input maxLength={40} value={roomForm.floor} onChange={(event) => setRoomForm({ ...roomForm, floor: event.target.value })} placeholder="Ground floor"/></label></div><div className={styles.formRow}><label>Adult capacity<input required type="number" min="1" max="100" value={roomForm.capacityAdults} onChange={(event) => setRoomForm({ ...roomForm, capacityAdults: event.target.value })}/></label><label>Child capacity<input required type="number" min="0" max="100" value={roomForm.capacityChildren} onChange={(event) => setRoomForm({ ...roomForm, capacityChildren: event.target.value })}/></label></div><label>Default nightly rate (€)<input type="number" min="0" step="0.01" value={roomForm.nightlyRate} onChange={(event) => setRoomForm({ ...roomForm, nightlyRate: event.target.value })} placeholder="0.00"/></label><div className={styles.formHint}><DoorOpen size={14}/> New units start active and ready. Seasonal rates and channel sync are not configured yet.</div></>}
      <div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={() => setModal(null)}>Cancel</button><button className={styles.primary} disabled={busy}><Check size={14}/>{busy ? "Saving…" : modal === "stay" ? "Save stay" : "Add room"}</button></div>
    </form></section></div>}
    {notice && <div className={styles.toast}><Check size={14}/>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={13}/></button></div>}
  </main>;
}

function RoomCard({ room, available, onHousekeeping, onOperational }: { room: Room; available: boolean; onHousekeeping: (status: HousekeepingStatus) => void; onOperational: (status: OperationalStatus) => void }) {
  const [nextStatus, setNextStatus] = useState(room.operational_status);
  useEffect(() => setNextStatus(room.operational_status), [room.operational_status]);
  return <article className={styles.roomCard}><div className={styles.roomTop}><span className={styles.roomIcon}><BedDouble size={17}/></span><span className={`${styles.availability} ${available ? styles.available : styles.unavailable}`}><i/>{available ? "Available for selected dates" : "Unavailable / dates conflict"}</span></div><div className={styles.roomName}><div><small>{room.unit_code} · {roomTypeLabel[room.unit_type] ?? room.unit_type}</small><h3>{room.name}</h3></div><b>{euro.format(Number(room.nightly_rate))}<small>/ night</small></b></div><div className={styles.roomFacts}><span><Users size={13}/>{room.capacity_adults} adults{room.capacity_children ? ` · ${room.capacity_children} children` : ""}</span><span><House size={13}/>{room.floor_label || "Floor not set"}</span></div><div className={styles.roomState}><span className={`${styles.status} ${styles[`house_${room.housekeeping_status}`]}`}>{roomStatusLabel[room.housekeeping_status]}</span><span className={`${styles.status} ${styles[`op_${room.operational_status}`]}`}>{operationalLabel[room.operational_status]}</span></div><div className={styles.roomActions}><button className={styles.action} onClick={() => onHousekeeping(nextHousekeeping[room.housekeeping_status] ?? "dirty")}>{transitionLabel[room.housekeeping_status]}</button><select aria-label={`Operational state for ${room.unit_code}`} value={nextStatus} onChange={(event) => { const value = event.target.value as OperationalStatus; setNextStatus(value); onOperational(value); }}><option value="active">In service</option><option value="maintenance">Maintenance</option><option value="blocked">Blocked</option></select></div></article>;
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className={styles.empty}>{icon}<b>{title}</b><span>{text}</span></div>;
}
