export type BusinessSector =
  | "transfers"
  | "hospitality"
  | "accommodation"
  | "retail"
  | "field_service"
  | "professional_services"
  | "business";

export type OrganizationScope = {
  organizationId: string;
  branchId: string | null;
};

export type ScopedRecord = OrganizationScope & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type CustomerRecord = ScopedRecord & {
  customerNumber: string | null;
  displayName: string;
  taxIdentifier: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  preferredLanguage: string;
  notes: string | null;
};

export type CatalogItemType = "service" | "product" | "menu_item" | "ingredient" | "fee";

export type InventoryItem = ScopedRecord & {
  sku: string | null;
  name: string;
  itemType: "product" | "ingredient";
  category: string | null;
  unitOfMeasure: string;
  unitPrice: number;
  currency: string;
  onHand: number;
  lastUnitCost: number | null;
  lastMovementAt: string | null;
};

export type StockMovement = ScopedRecord & {
  catalogItemId: string;
  movementType: "receipt" | "sale" | "waste" | "transfer_in" | "transfer_out" | "adjustment" | "return";
  quantityDelta: number;
  unitOfMeasure: string;
  unitCost: number | null;
  sourceType: string | null;
  sourceId: string | null;
  note: string | null;
  recordedBy: string | null;
  occurredAt: string;
};

export type TransferStatus =
  | "confirmed"
  | "needs_driver"
  | "driver_assigned"
  | "on_the_way"
  | "completed"
  | "cancelled";

export type TransferBooking = ScopedRecord & {
  sector: "transfers";
  reference: string;
  serviceAt: string;
  guestName: string;
  guestPhone: string | null;
  pickup: string;
  destination: string;
  passengerCount: number;
  arrivalReference: string | null;
  driverId: string | null;
  vehicleId: string | null;
  status: TransferStatus;
  notes: string | null;
};

export type RestaurantOrderStatus = "draft" | "sent_to_kitchen" | "bill_requested" | "paid";

export type RestaurantOrderLine = {
  id: string;
  itemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  sentQuantity: number;
  note: string;
};

export type RestaurantOrder = ScopedRecord & {
  sector: "hospitality";
  tableId: string;
  guestCount: number;
  lines: RestaurantOrderLine[];
  kitchenNote: string | null;
  status: RestaurantOrderStatus;
  ticketReference: string | null;
};

export type RestaurantMenuItem = {
  id: string;
  name: string;
  category: string;
  unitPrice: number;
  kitchenStation: "kitchen" | "bar";
  available: boolean;
  imageUrl?: string | null;
};

export type BusinessShiftStatus = "open" | "closed" | "reconciled" | "voided";

export type PointOfSaleRegister = ScopedRecord & {
  sector: "hospitality" | "retail";
  code: string;
  name: string;
  branchId: string;
  isActive: boolean;
};

export type BusinessShift = ScopedRecord & {
  registerId: string;
  waiterId: string | null;
  branchId: string;
  openedBy: string | null;
  closedBy: string | null;
  status: BusinessShiftStatus;
  openingFloat: number;
  expectedCash: number | null;
  countedCash: number | null;
  cashVariance: number | null;
  openedAt: string;
  closedAt: string | null;
  reconciledAt: string | null;
};

export type CashMovement = ScopedRecord & {
  shiftId: string;
  paymentId: string | null;
  movementType: "opening_float" | "cash_sale" | "cash_refund" | "cash_in" | "cash_out" | "cash_drop" | "adjustment";
  direction: "in" | "out";
  amount: number;
  recordedBy: string | null;
  occurredAt: string;
};

export type WorkOrderStatus = "open" | "scheduled" | "in_progress" | "completed" | "cancelled";
export type AppointmentStatus = "booked" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show";

export type WorkOrder = ScopedRecord & {
  reference: string;
  customerId: string | null;
  customerName: string;
  title: string;
  description: string | null;
  location: string | null;
  assignedTo: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  status: WorkOrderStatus;
  scheduledAt: string | null;
  dueAt: string | null;
};

export type ClientAppointment = ScopedRecord & {
  reference: string;
  customerId: string | null;
  customerName: string;
  title: string;
  location: string | null;
  assignedTo: string | null;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  notes: string | null;
};

export type AccommodationUnitStatus = "active" | "maintenance" | "blocked";
export type HousekeepingStatus = "ready" | "dirty" | "cleaning" | "inspected";
export type StayStatus = "inquiry" | "confirmed" | "checked_in" | "checked_out" | "cancelled" | "no_show";

export type AccommodationUnit = ScopedRecord & {
  code: string;
  name: string;
  unitType: "room" | "suite" | "apartment" | "villa" | "bed";
  capacityAdults: number;
  capacityChildren: number;
  floor: string | null;
  nightlyRate: number;
  currency: string;
  operationalStatus: AccommodationUnitStatus;
  housekeepingStatus: HousekeepingStatus;
  isActive: boolean;
};

export type AccommodationStay = ScopedRecord & {
  reference: string;
  unitId: string | null;
  customerId: string | null;
  guestName: string;
  guestPhone: string | null;
  guestEmail: string | null;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  status: StayStatus;
  bookingSource: "direct" | "phone" | "ota" | "walk_in" | "other";
  nightlyRate: number;
  totalAmount: number | null;
  notes: string | null;
};

const workOrderTransitions: Record<WorkOrderStatus, readonly WorkOrderStatus[]> = {
  open: ["scheduled", "in_progress", "cancelled"],
  scheduled: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const appointmentTransitions: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  booked: ["confirmed", "cancelled", "no_show"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function isWorkOrderStatus(value: string): value is WorkOrderStatus {
  return Object.hasOwn(workOrderTransitions, value);
}

export function isAppointmentStatus(value: string): value is AppointmentStatus {
  return Object.hasOwn(appointmentTransitions, value);
}

export function nextWorkOrderStatus(status: WorkOrderStatus): WorkOrderStatus | null {
  return workOrderTransitions[status][0] ?? null;
}

export function nextAppointmentStatus(status: AppointmentStatus): AppointmentStatus | null {
  return appointmentTransitions[status][0] ?? null;
}

export function canTransitionWorkOrder(from: WorkOrderStatus, to: WorkOrderStatus): boolean {
  return workOrderTransitions[from].includes(to);
}

export function canTransitionAppointment(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return appointmentTransitions[from].includes(to);
}

const nextStatus: Partial<Record<TransferStatus, TransferStatus>> = {
  confirmed: "driver_assigned",
  needs_driver: "driver_assigned",
  driver_assigned: "on_the_way",
  on_the_way: "completed",
};

export function advanceTransferStatus(status: TransferStatus): TransferStatus {
  return nextStatus[status] ?? status;
}

export function canAssignTransfer(status: TransferStatus): boolean {
  return status !== "completed" && status !== "cancelled";
}

export const coreEntities = [
  "organizations",
  "branches",
  "users",
  "memberships",
  "customers",
  "suppliers",
  "catalog_items",
  "bookings",
  "documents",
  "payments",
  "stock_movements",
  "work_orders",
  "appointments",
  "business_shifts",
  "pos_registers",
  "restaurant_orders",
  "kitchen_tickets",
  "audit_events",
] as const;

export const sectorPacks: Record<BusinessSector, readonly string[]> = {
  transfers: ["transfer_bookings", "dispatch", "drivers", "vehicles", "arrival_tracking"],
  hospitality: ["reservations", "floor_plan", "orders", "kitchen_tickets", "shifts", "recipes"],
  accommodation: ["room_inventory", "stays", "housekeeping"],
  retail: ["sales", "registers", "price_lists", "stock_counts"],
  field_service: ["tickets", "work_orders", "field_visits", "service_assets"],
  professional_services: ["appointments", "projects", "time_entries", "retainers"],
  business: ["customers", "suppliers", "sales_documents", "inventory", "work_orders", "appointments"],
};
