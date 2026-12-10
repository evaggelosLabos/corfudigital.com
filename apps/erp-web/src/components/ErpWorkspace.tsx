"use client";
import { apiFetch } from "@/lib/api-fetch";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { advanceTransferStatus, type BusinessSector, type TransferStatus } from "@repo/erp-core";
import { WaiterPda } from "./WaiterPda";
import { RestaurantKitchen } from "./RestaurantKitchen";
import { RestaurantShifts } from "./RestaurantShifts";
import { BusinessCore } from "./BusinessCore";
import { BusinessSales } from "./BusinessSales";
import { BusinessOperations } from "./BusinessOperations";
import { AccommodationWorkspace } from "./AccommodationWorkspace";
import { BusinessProcurement } from "./BusinessProcurement";
import { FleetTracking } from "./FleetTracking";
import { PartnerMessaging } from "./PartnerMessaging";
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, Bike, Building2, CalendarDays,
  CarFront, Check, ChevronDown, CircleHelp, Clock3, Coffee, Command, CreditCard,
  FileText, Gauge, LayoutDashboard, MapPin, Menu, MessageCircle, MoreHorizontal, Package,
  Plus, Search, Settings2, Ship, Sparkles, Truck, Users, Utensils, Wallet, X,
} from "lucide-react";

type Sector = BusinessSector;
type SharedSector = Exclude<Sector, "transfers" | "hospitality">;
type ModuleKey = string;
type Tone = "blue" | "green" | "purple" | "amber";
type OperationRow = { id?: string; driverId?: string | null; vehicleId?: string | null; time: string; title: string; detail: string; customer: string; driver: string; car: string; status: string; tone: Tone; initials: string };
type TransferResources = { drivers: { id: string; display_name: string }[]; vehicles: { id: string; registration: string; make: string | null; model: string | null; passenger_capacity: number }[] };
type ApiTransfer = { id: string; reference: string; service_at: string; guest_name: string; pickup: string; destination: string; passenger_count: number; arrival_reference: string | null; driver_id: string | null; vehicle_id: string | null; status: string; driver_name: string | null; vehicle_label: string | null };

const transferStatusUi: Record<string, { label: string; tone: Tone }> = {
  confirmed: { label: "Confirmed", tone: "purple" }, needs_driver: { label: "Needs driver", tone: "amber" },
  driver_assigned: { label: "Driver assigned", tone: "green" }, on_the_way: { label: "On the way", tone: "blue" },
  completed: { label: "Completed", tone: "purple" }, cancelled: { label: "Cancelled", tone: "amber" },
};
function fromApiTransfer(booking: ApiTransfer): OperationRow {
  const state = transferStatusUi[booking.status] ?? transferStatusUi.needs_driver;
  return {
    id: booking.id, driverId: booking.driver_id, vehicleId: booking.vehicle_id,
    time: new Date(booking.service_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }),
    title: `${booking.pickup} → ${booking.destination}`, detail: `${booking.passenger_count} guests${booking.arrival_reference ? ` · ${booking.arrival_reference}` : ""}`,
    customer: booking.guest_name, driver: booking.driver_name ?? "Pending", car: booking.vehicle_label ?? "Needs assignment",
    status: state.label, tone: state.tone, initials: booking.guest_name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(""),
  };
}

const moduleSets: Record<Sector, { label: string; icon: typeof CarFront; modules: { key: string; label: string; icon: typeof CarFront }[] }> = {
  transfers: { label: "Transfers & tours", icon: CarFront, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "bookings", label: "Bookings", icon: CalendarDays },
    { key: "dispatch", label: "Live dispatch", icon: MapPin }, { key: "fleet", label: "Fleet & crew", icon: CarFront },
    { key: "partners", label: "Partner chat", icon: MessageCircle },
    { key: "guests", label: "Guests", icon: Users }, { key: "finance", label: "Finance", icon: CreditCard },
    { key: "purchasing", label: "Purchasing", icon: Truck },
  ] },
  hospitality: { label: "Restaurants & bars", icon: Utensils, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "floor", label: "Floor & tables", icon: Utensils },
    { key: "orders", label: "Orders", icon: Coffee }, { key: "bookings", label: "Reservations", icon: CalendarDays },
    { key: "stock", label: "Menu & photos", icon: Package }, { key: "shifts", label: "Waiters & cash", icon: Wallet },
    { key: "purchasing", label: "Purchasing", icon: Truck },
    { key: "finance", label: "Finance", icon: CreditCard },
  ] },
  accommodation: { label: "Accommodation", icon: Building2, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "operations", label: "Stays & rooms", icon: CalendarDays },
    { key: "customers", label: "Guests", icon: Users }, { key: "suppliers", label: "Suppliers", icon: Building2 },
    { key: "sales", label: "Sales & invoices", icon: FileText }, { key: "purchasing", label: "Purchasing", icon: Truck },
  ] },
  retail: { label: "Retail & wholesale", icon: Package, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "sales", label: "Sales & invoices", icon: FileText },
    { key: "inventory", label: "Inventory", icon: Package }, { key: "purchasing", label: "Purchasing", icon: Truck }, { key: "customers", label: "Customers", icon: Users },
    { key: "suppliers", label: "Suppliers", icon: Building2 }, { key: "operations", label: "Work & appointments", icon: Activity },
  ] },
  field_service: { label: "Field service", icon: MapPin, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "operations", label: "Work orders", icon: Activity },
    { key: "customers", label: "Customers", icon: Users }, { key: "inventory", label: "Parts & stock", icon: Package }, { key: "purchasing", label: "Purchasing", icon: Truck },
    { key: "sales", label: "Sales & invoices", icon: FileText },
  ] },
  professional_services: { label: "Professional services", icon: Users, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "operations", label: "Appointments & projects", icon: CalendarDays },
    { key: "customers", label: "Clients", icon: Users }, { key: "sales", label: "Sales & invoices", icon: FileText }, { key: "purchasing", label: "Purchasing", icon: Truck },
  ] },
  business: { label: "Business workspace", icon: Activity, modules: [
    { key: "overview", label: "Overview", icon: LayoutDashboard }, { key: "customers", label: "Customers", icon: Users },
    { key: "suppliers", label: "Suppliers", icon: Building2 },
    { key: "sales", label: "Sales & invoices", icon: FileText }, { key: "operations", label: "Work orders & appointments", icon: CalendarDays },
    { key: "inventory", label: "Inventory", icon: Package }, { key: "finance", label: "Finance", icon: CreditCard }, { key: "purchasing", label: "Purchasing", icon: Truck },
  ] },
};

const rideRows: OperationRow[] = [
  { time: "09:15", title: "Airport → Old Town", detail: "2 guests · Aegean 442", customer: "Theodora M.", driver: "Nikos P.", car: "Mercedes Vito", status: "On the way", tone: "blue", initials: "TM" },
  { time: "10:00", title: "Port → Kontokali Bay", detail: "4 guests · Cruise arrival", customer: "James & Olivia", driver: "Maria K.", car: "VW Caravelle", status: "Driver assigned", tone: "green", initials: "JO" },
  { time: "10:30", title: "Private island tour", detail: "6 guests · 5 hours", customer: "Sofia R.", driver: "Alex D.", car: "Mercedes Vito", status: "Confirmed", tone: "purple", initials: "SR" },
  { time: "11:10", title: "Villa pickup · Nissaki", detail: "3 guests · To airport", customer: "Luca B.", driver: "Pending", car: "Premium sedan", status: "Needs driver", tone: "amber", initials: "LB" },
];

const hospitalityRows: OperationRow[] = [
  { time: "12:00", title: "Table 8 · Terrace", detail: "4 guests · Birthday note", customer: "Eleni P.", driver: "Window table", car: "À la carte", status: "Arriving soon", tone: "blue", initials: "EP" },
  { time: "12:15", title: "Table 3 · Inside", detail: "2 guests · Allergy: nuts", customer: "Marco D.", driver: "Quiet corner", car: "Tasting menu", status: "Confirmed", tone: "green", initials: "MD" },
  { time: "12:30", title: "Table 12 · Garden", detail: "6 guests · High chair", customer: "Sofia R.", driver: "Garden room", car: "À la carte", status: "Seated", tone: "purple", initials: "SR" },
  { time: "13:00", title: "Bar · Walk-in", detail: "2 guests · No preference", customer: "Luca B.", driver: "Bar seats", car: "Drinks & snacks", status: "Needs table", tone: "amber", initials: "LB" },
];
const businessRows: OperationRow[] = [
  { time: "09:20", title: "Invoice · CD-1048", detail: "Website care · due 30 Jun", customer: "Ionian Stays", driver: "E. Lampos", car: "€680.00", status: "Sent", tone: "blue", initials: "IS" },
  { time: "10:05", title: "Service job · SJ-208", detail: "Air conditioning · Old Town", customer: "Blue Door Suites", driver: "Nikos P.", car: "Priority", status: "In progress", tone: "green", initials: "BD" },
  { time: "10:40", title: "New order · PO-311", detail: "6 line items · stock replenishment", customer: "Corfu Market", driver: "Maria K.", car: "€342.50", status: "Processing", tone: "purple", initials: "CM" },
  { time: "11:15", title: "Appointment · AC-091", detail: "Quarterly review · 45 min", customer: "Asteria Travel", driver: "Evangelos L.", car: "Meeting room", status: "Needs review", tone: "amber", initials: "AT" },
];

const titles: Record<string, string> = {
  overview: "Today at a glance", bookings: "Bookings & reservations", dispatch: "Live dispatch",
  fleet: "Fleet & crew", guests: "Guest relationships", finance: "Finance overview", floor: "Floor & tables",
  orders: "Live orders", stock: "Menu & photos", shifts: "Waiters & cash", customers: "Customer workspace", sales: "Sales & invoices",
  operations: "Work orders & appointments", inventory: "Inventory", suppliers: "Supplier workspace",
  purchasing: "Purchasing",
};

const overviewMetrics: Record<Sector, { label: string; value: string; delta: string; icon: typeof Activity; tint: string; up?: boolean }[]> = {
  transfers: [
    { label: "Bookings today", value: "42", delta: "+18.4%", icon: CalendarDays, tint: "tint-blue" },
    { label: "Revenue today", value: "€2,840", delta: "+12.6%", icon: CreditCard, tint: "tint-green" },
    { label: "Vehicles on route", value: "8 / 12", delta: "67% active", icon: CarFront, tint: "tint-purple", up: false },
    { label: "Avg. booking value", value: "€67.62", delta: "+€8.10", icon: Gauge, tint: "tint-amber" },
  ],
  hospitality: [
    { label: "Covers today", value: "186", delta: "+12.8%", icon: CalendarDays, tint: "tint-blue" },
    { label: "Net sales", value: "€4,820", delta: "+8.2%", icon: CreditCard, tint: "tint-green" },
    { label: "Tables in service", value: "18 / 24", delta: "75% occupied", icon: Utensils, tint: "tint-purple", up: false },
    { label: "Avg. spend / cover", value: "€25.91", delta: "+€2.40", icon: Gauge, tint: "tint-amber" },
  ],
  accommodation: [
    { label: "Arrivals today", value: "14", delta: "+9.2%", icon: CalendarDays, tint: "tint-blue" },
    { label: "Room revenue", value: "€6,240", delta: "+11.4%", icon: CreditCard, tint: "tint-green" },
    { label: "Rooms occupied", value: "32 / 40", delta: "80% occupied", icon: Building2, tint: "tint-purple", up: false },
    { label: "Avg. nightly rate", value: "€142.50", delta: "+€6.20", icon: Gauge, tint: "tint-amber" },
  ],
  retail: [
    { label: "Sales today", value: "68", delta: "+7.1%", icon: Package, tint: "tint-blue" },
    { label: "Net sales", value: "€3,460", delta: "+10.3%", icon: CreditCard, tint: "tint-green" },
    { label: "Tracked items", value: "1,284", delta: "36 low stock", icon: Package, tint: "tint-purple", up: false },
    { label: "Avg. basket", value: "€50.88", delta: "+€3.10", icon: Gauge, tint: "tint-amber" },
  ],
  field_service: [
    { label: "Jobs today", value: "18", delta: "+4.2%", icon: CalendarDays, tint: "tint-blue" },
    { label: "Service revenue", value: "€2,160", delta: "+14.0%", icon: CreditCard, tint: "tint-green" },
    { label: "Technicians active", value: "6 / 8", delta: "75% assigned", icon: Users, tint: "tint-purple", up: false },
    { label: "Avg. job value", value: "€120.00", delta: "+€9.20", icon: Gauge, tint: "tint-amber" },
  ],
  professional_services: [
    { label: "Appointments", value: "12", delta: "+2 this week", icon: CalendarDays, tint: "tint-blue" },
    { label: "Fees collected", value: "€1,940", delta: "+8.6%", icon: CreditCard, tint: "tint-green" },
    { label: "Team available", value: "5 / 7", delta: "71% scheduled", icon: Users, tint: "tint-purple", up: false },
    { label: "Avg. engagement", value: "€485.00", delta: "+€24.00", icon: Gauge, tint: "tint-amber" },
  ],
  business: [
    { label: "Active work", value: "16", delta: "+3 today", icon: Activity, tint: "tint-blue" },
    { label: "Revenue today", value: "€2,840", delta: "+12.6%", icon: CreditCard, tint: "tint-green" },
    { label: "Team assigned", value: "8 / 12", delta: "67% active", icon: Users, tint: "tint-purple", up: false },
    { label: "Open follow-ups", value: "7", delta: "2 due today", icon: Gauge, tint: "tint-amber" },
  ],
};

const scheduleCopy: Record<Sector, { title: string; subtitle: string; service: string; guest: string; assignment: string; view: string; viewKey: string }> = {
  transfers: { title: "Upcoming transfers", subtitle: "The next few hours, all in one place.", service: "SERVICE", guest: "GUEST", assignment: "ASSIGNED TO", view: "View dispatch", viewKey: "dispatch" },
  hospitality: { title: "Upcoming reservations", subtitle: "A little preparation makes every welcome feel effortless.", service: "RESERVATION", guest: "GUEST", assignment: "PREFERENCE", view: "View reservations", viewKey: "bookings" },
  accommodation: { title: "Upcoming guest schedule", subtitle: "Coordinate arrivals, guest requests and follow-ups.", service: "GUEST SERVICE", guest: "GUEST", assignment: "ASSIGNED TO", view: "View schedule", viewKey: "operations" },
  retail: { title: "Recent store activity", subtitle: "Sales, stock and follow-up work for your team.", service: "ACTIVITY", guest: "CUSTOMER", assignment: "OWNER", view: "View operations", viewKey: "operations" },
  field_service: { title: "Scheduled jobs", subtitle: "See the next service visits and work that needs attention.", service: "JOB", guest: "CUSTOMER", assignment: "TECHNICIAN", view: "View work orders", viewKey: "operations" },
  professional_services: { title: "Upcoming client work", subtitle: "Appointments and follow-ups for your client team.", service: "ENGAGEMENT", guest: "CLIENT", assignment: "OWNER", view: "View appointments", viewKey: "operations" },
  business: { title: "Business activity", subtitle: "A shared view of the work moving through your business.", service: "ACTIVITY", guest: "CUSTOMER", assignment: "OWNER", view: "View operations", viewKey: "operations" },
};

function Metric({ label, value, delta, icon: Icon, tint, up = true }: { label: string; value: string; delta: string; icon: typeof Activity; tint: string; up?: boolean }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tint}`}><Icon size={17} /></span></div><div className="metric-value">{value}</div><div className="metric-foot"><span className={up ? "delta positive" : "delta neutral"}>{up ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}{delta}</span><span>vs. last week</span></div></article>;
}

export function ErpWorkspace() {
  const [sector, setSector] = useState<Sector>("transfers");
  const [active, setActive] = useState<ModuleKey>("overview");
  const [query, setQuery] = useState("");
  const [range, setRange] = useState("Today");
  const [notice, setNotice] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [assignmentRow, setAssignmentRow] = useState<OperationRow | null>(null);
  const [transferRows, setTransferRows] = useState<OperationRow[]>(rideRows);
  const [reservationRows, setReservationRows] = useState<OperationRow[]>(hospitalityRows);
  const [transferStorageReady, setTransferStorageReady] = useState(false);
  const [remoteTransfers, setRemoteTransfers] = useState(false);
  const [transferResources, setTransferResources] = useState<TransferResources>({ drivers: [], vehicles: [] });
  const [guestName, setGuestName] = useState("");
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupTime, setPickupTime] = useState("12:00");
  const [passengers, setPassengers] = useState("2");
  const [flight, setFlight] = useState("");
  const [assignedDriver, setAssignedDriver] = useState("");
  const [assignedVehicle, setAssignedVehicle] = useState("");
  const config = moduleSets[sector];
  const usesSharedCore = sector !== "hospitality" && sector !== "transfers";
  const sharedSector = sector as SharedSector;
  const rows = sector === "hospitality" ? reservationRows : sector === "transfers" ? transferRows : sector === "accommodation" ? [] : businessRows;
  const filteredRows = useMemo(() => rows.filter((row) => `${row.title} ${row.customer} ${row.detail} ${row.driver}`.toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const activeTitle = active === "overview" ? titles[active] : (config.modules.find((module) => module.key === active)?.label ?? titles[active] ?? active);
  const listCopy = scheduleCopy[sector];
  const startNewRecord = () => {
    if (sector === "transfers" || sector === "hospitality") setCreateOpen(true);
    else setActive(sector === "retail" ? "sales" : "operations");
  };
  const showNotice = (message: string) => {
    if (sector === "hospitality" && message.endsWith(" details selected.")) {
      const title = message.slice(0, -" details selected.".length);
      const nextState: Record<string, { status: string; tone: Tone }> = {
        Confirmed: { status: "Arriving soon", tone: "blue" },
        "Arriving soon": { status: "Seated", tone: "purple" },
        Seated: { status: "Completed", tone: "green" },
        Completed: { status: "Confirmed", tone: "green" },
      };
      setReservationRows((current) => current.map((item) => {
        if (item.title !== title) return item;
        const next = nextState[item.status] ?? nextState.Confirmed;
        return { ...item, ...next };
      }));
      setNotice(`${title} · reservation updated`); window.setTimeout(() => setNotice(""), 2800); return;
    }
    if (sector === "transfers" && message.endsWith(" details selected.")) {
      const title = message.slice(0, -" details selected.".length);
      const row = transferRows.find((item) => item.title === title);
      if (row) {
        if (row.status === "Needs driver" || row.driver === "Pending" || !row.vehicleId) {
          setAssignedDriver(row.driverId ?? ""); setAssignedVehicle(row.vehicleId ?? ""); setAssignmentRow(row);
        }
        else advanceTransfer(row);
        return;
      }
    }
    setNotice(message); window.setTimeout(() => setNotice(""), 2800);
  };
  useEffect(() => {
    try { const saved = window.localStorage.getItem("corfu-digital-erp-transfers-v1"); if (saved) setTransferRows(JSON.parse(saved) as OperationRow[]); } catch { /* use the sample rows */ }
    try { const saved = window.localStorage.getItem("corfu-digital-erp-reservations-v1"); if (saved) setReservationRows(JSON.parse(saved) as OperationRow[]); } catch { /* use the sample rows */ }
    setTransferStorageReady(true);
    void apiFetch("/api/transfers", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) return;
      const data = await response.json() as { bookings: ApiTransfer[] };
      setTransferRows(data.bookings.map(fromApiTransfer)); setRemoteTransfers(true);
    }).catch(() => undefined);
    void apiFetch("/api/transfers/resources", { cache: "no-store" }).then(async (response) => {
      if (response.ok) setTransferResources(await response.json() as TransferResources);
    }).catch(() => undefined);
  }, []);
  useEffect(() => { if (!transferStorageReady || remoteTransfers) return; try { window.localStorage.setItem("corfu-digital-erp-transfers-v1", JSON.stringify(transferRows)); } catch { /* browser storage may be disabled */ } }, [transferRows, transferStorageReady, remoteTransfers]);
  useEffect(() => { if (!transferStorageReady) return; try { window.localStorage.setItem("corfu-digital-erp-reservations-v1", JSON.stringify(reservationRows)); } catch { /* browser storage may be disabled */ } }, [reservationRows, transferStorageReady]);
  const createBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = guestName.trim();
    if (!name || !pickup.trim() || !destination.trim()) return;
    if (sector === "hospitality") {
      const row: OperationRow = {
        time: pickupTime, title: `${destination.trim()} · ${pickup.trim()}`,
        detail: `${passengers} guests${flight.trim() ? ` · ${flight.trim()}` : " · À la carte"}`,
        customer: name, driver: "Table requested", car: "Reservation",
        status: "Confirmed", tone: "green",
        initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(""),
      };
      setReservationRows((current) => [...current, row].sort((a, b) => a.time.localeCompare(b.time)));
      setGuestName(""); setPickup(""); setDestination(""); setPickupTime("12:00"); setPassengers("2"); setFlight("");
      setCreateOpen(false); setSector("hospitality"); setActive("bookings"); showNotice("Reservation added to today’s service list."); return;
    }
    if (remoteTransfers) {
      const serviceDate = new Date();
      const [hours, minutes] = pickupTime.split(":").map(Number);
      serviceDate.setHours(hours ?? 12, minutes ?? 0, 0, 0);
      try {
        const response = await apiFetch("/api/transfers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ guestName: name, pickup: pickup.trim(), destination: destination.trim(), serviceAt: serviceDate.toISOString(), passengerCount: Number(passengers), arrivalReference: flight.trim() || null }) });
        if (!response.ok) { const result = await response.json().catch(() => ({})) as { error?: string }; showNotice(result.error ?? "Booking could not be saved."); return; }
        const result = await apiFetch("/api/transfers", { cache: "no-store" });
        if (result.ok) setTransferRows(((await result.json()) as { bookings: ApiTransfer[] }).bookings.map(fromApiTransfer));
      } catch { showNotice("Could not reach the shared transfer service."); return; }
      setGuestName(""); setPickup(""); setDestination(""); setPickupTime("12:00"); setPassengers("2"); setFlight(""); setCreateOpen(false); setSector("transfers"); setActive("dispatch"); showNotice("Booking saved to the shared dispatch board."); return;
    }
    const row: OperationRow = {
      time: pickupTime, title: `${pickup.trim()} → ${destination.trim()}`,
      detail: `${passengers} guests${flight.trim() ? ` · ${flight.trim()}` : " · Private transfer"}`,
      customer: name, driver: "Pending", car: "Needs assignment",
      status: "Needs driver", tone: "amber",
      initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(""),
    };
    setTransferRows((current) => [...current, row].sort((a, b) => a.time.localeCompare(b.time)));
    setGuestName(""); setPickup(""); setDestination(""); setPickupTime("12:00"); setPassengers("2"); setFlight(""); setAssignedDriver("");
    setCreateOpen(false); setSector("transfers"); setActive("dispatch"); showNotice("Booking added to the dispatch board.");
  };
  const advanceTransfer = async (row: OperationRow) => {
    const statusKey: Partial<Record<string, TransferStatus>> = { "Needs driver": "needs_driver", Confirmed: "confirmed", "Driver assigned": "driver_assigned", "On the way": "on_the_way", Completed: "completed", Cancelled: "cancelled" };
    const next = advanceTransferStatus(statusKey[row.status] ?? "confirmed");
    if (remoteTransfers && row.id) {
      try {
        const response = await apiFetch(`/api/transfers/${row.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: next }) });
        if (!response.ok) { const result = await response.json().catch(() => ({})) as { error?: string }; showNotice(result.error ?? "Transfer status could not be updated."); return; }
      } catch { showNotice("Could not reach the shared transfer service."); return; }
    }
    const label: Record<TransferStatus, string> = { confirmed: "Confirmed", needs_driver: "Needs driver", driver_assigned: "Driver assigned", on_the_way: "On the way", completed: "Completed", cancelled: "Cancelled" };
    const tone: Record<TransferStatus, Tone> = { confirmed: "purple", needs_driver: "amber", driver_assigned: "green", on_the_way: "blue", completed: "purple", cancelled: "amber" };
    const state = { status: label[next], tone: tone[next] };
    setTransferRows((current) => current.map((item) => item === row ? { ...item, ...state, driver: item.driver === "Pending" ? "Select driver" : item.driver } : item));
    setNotice(`${row.title} · ${state.status}`); window.setTimeout(() => setNotice(""), 2800);
  };
  const saveAssignment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignmentRow || !assignedDriver || !assignedVehicle) return;
    const selectedDriver = transferResources.drivers.find((driver) => driver.id === assignedDriver);
    const selectedVehicle = transferResources.vehicles.find((vehicle) => vehicle.id === assignedVehicle);
    if (remoteTransfers && assignmentRow.id) {
      try {
        const response = await apiFetch(`/api/transfers/${assignmentRow.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ driverId: assignedDriver, vehicleId: assignedVehicle }) });
        if (!response.ok) { const result = await response.json().catch(() => ({})) as { error?: string }; showNotice(result.error ?? "Assignment could not be saved."); return; }
        const result = await apiFetch("/api/transfers", { cache: "no-store" });
        if (result.ok) setTransferRows(((await result.json()) as { bookings: ApiTransfer[] }).bookings.map(fromApiTransfer));
      } catch { showNotice("Could not reach the shared transfer service."); return; }
    } else {
      setTransferRows((current) => current.map((item) => item === assignmentRow ? { ...item, driver: selectedDriver?.display_name ?? assignedDriver, car: selectedVehicle ? [selectedVehicle.make, selectedVehicle.model, selectedVehicle.registration].filter(Boolean).join(" ") : assignedVehicle, driverId: assignedDriver, vehicleId: assignedVehicle, status: "Driver assigned", tone: "green" } : item));
    }
    setAssignmentRow(null); setAssignedDriver(""); setAssignedVehicle("");
    setNotice("Driver and vehicle assigned."); window.setTimeout(() => setNotice(""), 2800);
  };

  if (sector === "transfers" && active === "fleet") return <FleetTracking onBack={() => setActive("overview")} />;
  if (sector === "transfers" && active === "partners") return <PartnerMessaging />;
  if (sector === "hospitality" && active === "orders") return <WaiterPda onBack={() => setActive("overview")} />;
  if (sector === "hospitality" && active === "stock") return <RestaurantKitchen onBack={() => setActive("overview")} />;
  if (sector === "hospitality" && active === "shifts") return <RestaurantShifts onBack={() => setActive("overview")} />;
  if (active === "purchasing") return <BusinessProcurement onBack={() => setActive("overview")} />;
  if (sector === "accommodation" && active === "operations") return <AccommodationWorkspace onBack={() => setActive("overview")} />;
  if (usesSharedCore && active === "customers") return <BusinessCore mode="customers" onBack={() => setActive("overview")} />;
  if (usesSharedCore && active === "suppliers") return <BusinessCore mode="suppliers" onBack={() => setActive("overview")} />;
  if (usesSharedCore && active === "inventory") return <BusinessCore mode="inventory" onBack={() => setActive("overview")} />;
  if (usesSharedCore && active === "sales") return <BusinessSales onBack={() => setActive("overview")} />;
  if (usesSharedCore && active === "operations") return <BusinessOperations onBack={() => setActive("overview")} sector={sharedSector} initialKind={sector === "accommodation" || sector === "professional_services" ? "appointment" : "work_order"} />;

  return <main className="erp-shell">
    <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><span>C</span><i /></div><div><b>corfu<span>digital</span></b><small>BUSINESS OS</small></div><button className="icon-button close-sidebar" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={18}/></button></div>
      <button className="workspace-switch" onClick={() => showNotice("Workspace switching will connect to your business accounts.")}><span className="workspace-logo">CD</span><span className="workspace-copy"><b>Corfu Digital</b><small>Operations workspace</small></span><ChevronDown size={16}/></button>
      <div className="side-label">WORKSPACE</div>
      <nav className="module-nav">{config.modules.map(({ key, label, icon: Icon }) => <button key={key} className={`nav-item ${active === key ? "active" : ""}`} onClick={() => { setActive(key); setSidebarOpen(false); }}><Icon size={17}/><span>{label}</span>{key === "dispatch" && sector === "transfers" && <i className="nav-live"/>}</button>)}</nav>
      <div className="side-label sector-label">INDUSTRY VIEW</div>
      <div className="sector-switcher">{(Object.keys(moduleSets) as Sector[]).map((key) => { const Icon = moduleSets[key].icon; return <button key={key} className={sector === key ? "sector-active" : ""} onClick={() => { setSector(key); setActive("overview"); }}><Icon size={15}/><span>{moduleSets[key].label}</span>{sector === key && <Check size={14}/>}</button>; })}</div>
      <div className="sidebar-bottom"><button className="nav-item" onClick={() => showNotice("Settings are ready for company setup.")}><Settings2 size={17}/><span>Settings</span></button><button className="nav-item" onClick={() => showNotice("Help centre is coming with the first release.")}><CircleHelp size={17}/><span>Help centre</span></button><div className="user-card"><div className="user-avatar">EL</div><div className="user-meta"><b>Evangelos Lampos</b><small>Workspace owner</small></div><MoreHorizontal size={18}/></div></div>
    </aside>
    {sidebarOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <section className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setSidebarOpen(true)}><Menu size={19}/></button><div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{config.label}</strong></div></div><div className="topbar-actions"><label className="search-box"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anything..."/><kbd><Command size={11}/> K</kbd></label><span className="top-divider"/><button className="icon-button notification-button" aria-label="Notifications" onClick={() => showNotice("You’re all caught up.")}><Bell size={18}/><i/></button><div className="header-avatar">EL</div></div></header>
      <div className="page-wrap">
        <section className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> SAMPLE OPERATIONS <span className="eyebrow-sep">·</span> CORFU, GREECE</div><h1>{activeTitle}<span>.</span></h1><p>A clear view of the moving parts that make your business run.</p></div><div className="heading-actions"><button className="button-secondary" onClick={() => setRange(range === "Today" ? "This week" : "Today")}><CalendarDays size={16}/>{range}<ChevronDown size={14}/></button><button className="button-primary" onClick={startNewRecord}><Plus size={17}/>{sector === "hospitality" ? "New reservation" : sector === "transfers" ? "New booking" : sector === "retail" ? "New sale" : sector === "accommodation" ? "New guest visit" : sector === "professional_services" ? "New appointment" : "New work order"}</button></div></section>
        <section className="metrics-grid">
          {overviewMetrics[sector].map((metric) => <Metric key={metric.label} {...metric} />)}
        </section>
        <section className="content-grid">
          <article className="panel revenue-panel"><div className="panel-heading"><div><h2>Revenue overview</h2><p>A healthy rhythm across your week</p></div><button className="select-button" onClick={() => setRange(range === "Today" ? "This week" : "Today")}>{range === "Today" ? "This week" : "Today"}<ChevronDown size={14}/></button></div><div className="chart-summary"><div><strong>{sector === "hospitality" ? "€24,690" : "€18,460"}</strong><span className="chart-change"><ArrowUpRight size={14}/> 14.6%</span></div><small>Revenue collected · week to date</small></div><div className="chart-wrap"><div className="chart-y"><span>€5k</span><span>€4k</span><span>€3k</span><span>€2k</span><span>€1k</span></div><div className="chart-area"><div className="chart-gridlines"><i/><i/><i/><i/><i/></div><div className="chart-bars">{[{ d: "Tue", a: 43, b: 25 }, { d: "Wed", a: 62, b: 39 }, { d: "Thu", a: 54, b: 30 }, { d: "Fri", a: 76, b: 48 }, { d: "Sat", a: 93, b: 56 }, { d: "Sun", a: 68, b: 42 }, { d: "Mon", a: 82, b: 51 }].map((x) => <div className="bar-group" key={x.d}><div className="bar-pair"><i style={{ height: `${x.a}%` }}/><i style={{ height: `${x.b}%` }}/></div><span>{x.d}</span></div>)}</div></div></div><div className="chart-legend"><span><i className="legend-current"/>This week</span><span><i className="legend-previous"/>Last week</span><span className="chart-footnote">Updated just now <span className="live-dot"/></span></div></article>
          <article className="panel pulse-panel"><div className="panel-heading"><div><h2>Operations pulse</h2><p>Your day, in real time</p></div><button className="more-button" aria-label="More options"><MoreHorizontal size={19}/></button></div><div className="pulse-ring"><div className="ring-center"><Activity size={21}/><strong>{sector === "hospitality" ? "76%" : "82%"}</strong><small>capacity</small></div></div><div className="pulse-stats"><div><span><i className="pulse-blue"/>In progress</span><b>{sector === "hospitality" ? "18" : "8"}</b></div><div><span><i className="pulse-pale"/>Available</span><b>{sector === "hospitality" ? "6" : "4"}</b></div><div><span><i className="pulse-amber"/>Needs attention</span><b className="attention-count">{sector === "hospitality" ? "2" : "3"}</b></div></div><button className="text-link" onClick={() => setActive(sector === "hospitality" ? "floor" : sector === "transfers" ? "dispatch" : "operations")}>Open live operations <ArrowRight size={15}/></button></article>
        </section>
        <section className="panel schedule-panel"><div className="panel-heading schedule-heading"><div><div className="section-title"><h2>{listCopy.title}</h2><span className="count-pill">{filteredRows.length} today</span></div><p>{listCopy.subtitle}</p></div><button className="text-link desktop-link" onClick={() => setActive(listCopy.viewKey)}>{listCopy.view} <ArrowRight size={15}/></button></div><div className="table-scroll"><table><thead><tr><th>TIME</th><th>{listCopy.service}</th><th>{listCopy.guest}</th><th>{listCopy.assignment}</th><th>STATUS</th><th/></tr></thead><tbody>{filteredRows.map((row) => <tr key={row.time + row.title}><td><div className="time-cell"><Clock3 size={14}/>{row.time}</div></td><td><div className="service-cell"><b>{row.title}</b><small>{row.detail}</small></div></td><td><div className="guest-cell"><span className={`guest-avatar avatar-${row.tone}`}>{row.initials}</span><b>{row.customer}</b></div></td><td><div className="assign-cell"><span className="assign-icon">{sector === "hospitality" ? <Utensils size={13}/> : sector === "transfers" ? <CarFront size={14}/> : <Activity size={14}/>}</span><span><b>{row.driver}</b><small>{row.car}</small></span></div></td><td><span className={`status status-${row.tone}`}><i/>{row.status}</span></td><td><button className="row-more" aria-label={`More options for ${row.title}`} onClick={() => showNotice(`${row.title} details selected.`)}><MoreHorizontal size={18}/></button></td></tr>)}</tbody></table>{filteredRows.length === 0 && <div className="empty-state">No matching business activity.</div>}</div><div className="mobile-view-all"><button className="text-link" onClick={() => setActive(listCopy.viewKey)}>{listCopy.view} <ArrowRight size={15}/></button></div></section>
        <footer className="page-footer"><span><Sparkles size={14}/> Made for the way Corfu works.</span><span>Corfu Digital <i/> Business OS <i/> Preview 0.1</span></footer>
      </div>
    </section>
    {createOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false); }}><section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title"><div className="modal-head"><div><span className="modal-kicker">{sector === "hospitality" ? "RESTAURANT · NEW RESERVATION" : "TRANSFERS · NEW BOOKING"}</span><h2 id="booking-title">{sector === "hospitality" ? "Add a reservation" : "Add a transfer"}</h2><p>{sector === "hospitality" ? "Add a guest party to today’s reservation list." : "Create a booking and place it on the dispatch board."}</p></div><button className="icon-button" type="button" aria-label="Close" onClick={() => setCreateOpen(false)}><X size={18}/></button></div><form onSubmit={createBooking}><div className="form-grid"><label className="form-field form-wide"><span>Guest name</span><input autoFocus required value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="e.g. Alex Morgan"/></label><label className="form-field"><span>{sector === "hospitality" ? "Seating area" : "Pickup location"}</span><input required value={pickup} onChange={(event) => setPickup(event.target.value)} placeholder={sector === "hospitality" ? "Terrace, garden, bar..." : "Airport, port, hotel..."}/></label><label className="form-field"><span>{sector === "hospitality" ? "Table / seating" : "Destination"}</span><input required value={destination} onChange={(event) => setDestination(event.target.value)} placeholder={sector === "hospitality" ? "e.g. Table 8" : "Hotel, villa, address..."}/></label><label className="form-field"><span>{sector === "hospitality" ? "Arrival time" : "Pickup time"}</span><input required type="time" value={pickupTime} onChange={(event) => setPickupTime(event.target.value)}/></label><label className="form-field"><span>{sector === "hospitality" ? "Party size" : "Passengers"}</span><input required type="number" min="1" max="99" value={passengers} onChange={(event) => setPassengers(event.target.value)}/></label><label className="form-field form-wide"><span>{sector === "hospitality" ? "Occasion / dietary note" : "Flight / arrival reference"}</span><input value={flight} onChange={(event) => setFlight(event.target.value)} placeholder="Optional"/></label></div><div className="form-note"><MapPin size={14}/> {sector === "hospitality" ? "Reservation is saved in this browser preview until a shared database is connected." : remoteTransfers ? "Booking is saved to your branch dispatch board." : "Booking stays in this browser preview until a shared database is connected."}</div><div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button className="button-primary" type="submit"><Plus size={15}/>{sector === "hospitality" ? "Add reservation" : "Add to dispatch"}</button></div></form></section></div>}
    {assignmentRow && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAssignmentRow(null); }}><section className="booking-modal assignment-modal" role="dialog" aria-modal="true" aria-labelledby="assignment-title"><div className="modal-head"><div><span className="modal-kicker">LIVE DISPATCH · ASSIGNMENT</span><h2 id="assignment-title">Assign a driver & vehicle</h2><p>{assignmentRow.title}</p></div><button className="icon-button" type="button" aria-label="Close" onClick={() => setAssignmentRow(null)}><X size={18}/></button></div><form onSubmit={saveAssignment}><div className="form-grid"><label className="form-field"><span>Driver</span><select required value={assignedDriver} onChange={(event) => setAssignedDriver(event.target.value)}><option value="">Choose driver</option>{remoteTransfers ? transferResources.drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.display_name}</option>) : <><option>Nikos P.</option><option>Maria K.</option><option>Alex D.</option></>}</select></label><label className="form-field"><span>Vehicle</span><select required value={assignedVehicle} onChange={(event) => setAssignedVehicle(event.target.value)}><option value="">Choose vehicle</option>{remoteTransfers ? transferResources.vehicles.filter((vehicle) => vehicle.passenger_capacity >= (Number(assignmentRow.detail.match(/\d+/)?.[0]) || 1)).map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{[vehicle.make, vehicle.model, vehicle.registration].filter(Boolean).join(" ")} · {vehicle.passenger_capacity} seats</option>) : <><option>Mercedes Vito</option><option>VW Caravelle</option><option>Premium sedan</option></>}</select></label></div><div className="form-note"><CarFront size={14}/> Assignment updates this booking on the dispatch board.</div><div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setAssignmentRow(null)}>Cancel</button><button className="button-primary" type="submit"><Check size={15}/>Confirm assignment</button></div></form></section></div>}
    {notice && <div className="toast-message"><span><Check size={15}/></span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14}/></button></div>}
  </main>;
}
