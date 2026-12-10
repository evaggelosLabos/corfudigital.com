"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, ChefHat, CirclePlus, Clock3, Coffee, GripVertical, Minus, Plus, ReceiptText, Search, Send, ShoppingBag, Sparkles, Utensils, Wine, X } from "lucide-react";
import type { RestaurantOrder, RestaurantOrderLine, RestaurantOrderStatus, RestaurantMenuItem } from "@repo/erp-core";
import styles from "./WaiterPda.module.css";

const demoCategories = ["Starters", "Salads", "Mains", "Sides", "Drinks", "Desserts"];
export const demoMenu: RestaurantMenuItem[] = [
  { id: "tzatziki", name: "House tzatziki", category: "Starters", unitPrice: 6.5, kitchenStation: "kitchen", available: true },
  { id: "saganaki", name: "Kefalotyri saganaki", category: "Starters", unitPrice: 9, kitchenStation: "kitchen", available: true },
  { id: "dolmades", name: "Vine leaves & herbs", category: "Starters", unitPrice: 8, kitchenStation: "kitchen", available: true },
  { id: "corfu-salad", name: "Corfu village salad", category: "Salads", unitPrice: 12, kitchenStation: "kitchen", available: true },
  { id: "dakos", name: "Tomato & barley rusk", category: "Salads", unitPrice: 10.5, kitchenStation: "kitchen", available: true },
  { id: "bourdeto", name: "Corfiot bourdeto", category: "Mains", unitPrice: 19.5, kitchenStation: "kitchen", available: true },
  { id: "sofrito", name: "Veal sofrito", category: "Mains", unitPrice: 21, kitchenStation: "kitchen", available: true },
  { id: "grilled-seabass", name: "Grilled sea bass", category: "Mains", unitPrice: 23, kitchenStation: "kitchen", available: true },
  { id: "chips", name: "Hand-cut potatoes", category: "Sides", unitPrice: 5, kitchenStation: "kitchen", available: true },
  { id: "water", name: "Still water 1L", category: "Drinks", unitPrice: 3.5, kitchenStation: "bar", available: true },
  { id: "ginger-beer", name: "Ginger beer", category: "Drinks", unitPrice: 4.5, kitchenStation: "bar", available: true },
  { id: "white-wine", name: "Robola by the glass", category: "Drinks", unitPrice: 7, kitchenStation: "bar", available: true },
  { id: "kumquat-spritz", name: "Kumquat spritz", category: "Drinks", unitPrice: 11, kitchenStation: "bar", available: true },
  { id: "pastitsada-dessert", name: "Sikomaida & honey", category: "Desserts", unitPrice: 7.5, kitchenStation: "kitchen", available: true },
  { id: "ice-cream", name: "Local ice cream", category: "Desserts", unitPrice: 6, kitchenStation: "kitchen", available: true },
];

const demoTableIds = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "B1", "B2"];
type ServiceTable = { id: string; code: string; section: string; capacity: number; status: string; itemCount: number; orderId: string | null };
type OpenWaiterShift = { id: string; waiter_name: string | null; register_name: string; status: "open" };
const statusLabels: Record<RestaurantOrderStatus, string> = {
  draft: "Draft order", sent_to_kitchen: "Sent to kitchen", bill_requested: "Bill requested", paid: "Paid",
};
const euro = (amount: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(amount);

function emptyOrder(tableId: string): RestaurantOrder {
  const now = new Date().toISOString();
  return {
    id: `draft-${tableId}`, organizationId: "demo", branchId: "corfu-main", createdAt: now,
    updatedAt: now, sector: "hospitality", tableId, guestCount: 2, lines: [], kitchenNote: "",
    status: "draft", ticketReference: null,
  };
}

export function WaiterPda({ onBack }: { onBack: () => void }) {
  const [selectedTable, setSelectedTable] = useState("T1");
  const [selectedCategory, setSelectedCategory] = useState("Mains");
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState<Record<string, RestaurantOrder>>({});
  const [menuItems, setMenuItems] = useState<RestaurantMenuItem[]>(demoMenu);
  const [serviceTables, setServiceTables] = useState<ServiceTable[]>([]);
  const [openShifts, setOpenShifts] = useState<OpenWaiterShift[]>([]);
  const [selectedShiftId, setSelectedShiftId] = useState("");
  const [layoutOrder, setLayoutOrder] = useState<string[]>([]);
  const [layoutBeforeEdit, setLayoutBeforeEdit] = useState<string[]>([]);
  const [draggedTable, setDraggedTable] = useState<string | null>(null);
  const [editingLayout, setEditingLayout] = useState(false);
  const [canEditLayout, setCanEditLayout] = useState(true);
  const [remoteMode, setRemoteMode] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const loadLocal = () => {
      try {
        const saved = window.localStorage.getItem("corfu-digital-erp-pda-orders-v1");
        const savedLayout = window.localStorage.getItem("corfu-digital-erp-pda-layout-v1");
        const savedMenu = window.localStorage.getItem("corfu-digital-erp-menu-items-v1");
        const savedImages = window.localStorage.getItem("corfu-digital-erp-menu-images-v1");
        const localMenu = savedMenu ? JSON.parse(savedMenu) as RestaurantMenuItem[] : [];
        const localImages = savedImages ? JSON.parse(savedImages) as Record<string, string> : {};
        if (active && (localMenu.length || Object.keys(localImages).length)) {
          const combined = [...demoMenu, ...localMenu.filter((item) => !demoMenu.some((demo) => demo.id === item.id))];
          setMenuItems(combined.map((item) => ({ ...item, imageUrl: localImages[item.id] ?? item.imageUrl ?? null })));
        }
        if (savedLayout && active) setLayoutOrder(JSON.parse(savedLayout) as string[]);
        if (saved && active) {
          const restored = JSON.parse(saved) as Record<string, RestaurantOrder>;
          setOrders(Object.fromEntries(Object.entries(restored).map(([tableId, order]) => [tableId, {
            ...order,
            lines: order.lines.map((line) => ({ ...line, sentQuantity: ["sent_to_kitchen", "bill_requested", "paid"].includes(order.status) ? line.quantity : (line.sentQuantity ?? 0) })),
          }])));
        }
      } catch { /* start with an empty service */ }
      if (active) setStorageReady(true);
    };
    void (async () => {
      try {
        const session = await apiFetch("/api/session", { cache: "no-store" });
        if (!session.ok) return loadLocal();
        const sessionData = await session.json();
        const [menuResponse, tablesResponse, ordersResponse] = await Promise.all([
          apiFetch("/api/restaurant/menu", { cache: "no-store" }),
          apiFetch("/api/restaurant/tables", { cache: "no-store" }),
          apiFetch("/api/restaurant/orders", { cache: "no-store" }),
        ]);
        if (![menuResponse, tablesResponse, ordersResponse].every((response) => response.ok)) return loadLocal();
        const [menuData, tableData, orderData] = await Promise.all([menuResponse.json(), tablesResponse.json(), ordersResponse.json()]);
        const shiftsResponse = await apiFetch("/api/restaurant/shifts", { cache: "no-store" });
        if (!shiftsResponse.ok) return loadLocal();
        const shiftData = await shiftsResponse.json();
        if (!active) return;
        const tables: ServiceTable[] = tableData.tables.map((table: { id: string; table_code: string; section: string; capacity: number; status: string; item_count: number; order_id: string | null }) => ({
          id: table.id, code: table.table_code, section: table.section, capacity: table.capacity, status: table.status, itemCount: Number(table.item_count), orderId: table.order_id,
        }));
        const liveMenu: RestaurantMenuItem[] = menuData.items.map((item: { id: string; name: string; category: string; unit_price: string; kitchen_station: "kitchen" | "bar"; imageUrl?: string | null }) => ({
          id: item.id, name: item.name, category: item.category, unitPrice: Number(item.unit_price), kitchenStation: item.kitchen_station, available: true, imageUrl: item.imageUrl ?? null,
        }));
        const liveOrders = Object.fromEntries(orderData.orders.map((order: { id: string; tableId: string; guestCount: number; status: RestaurantOrderStatus; kitchenNote: string | null; lines: RestaurantOrderLine[]; openedAt: string }) => [order.tableId, {
          id: order.id, organizationId: "live", branchId: "live", createdAt: order.openedAt, updatedAt: order.openedAt,
          sector: "hospitality" as const, tableId: order.tableId, guestCount: Number(order.guestCount), lines: order.lines,
          kitchenNote: order.kitchenNote, status: order.status, ticketReference: null,
        } satisfies RestaurantOrder]));
        setServiceTables(tables);
        setLayoutOrder(tables.map((table) => table.id));
        setCanEditLayout(["owner", "admin", "manager"].includes(sessionData.role));
        setMenuItems(liveMenu);
        if (liveMenu[0]?.category) setSelectedCategory(liveMenu[0].category);
        setOrders(liveOrders);
        const liveShifts: OpenWaiterShift[] = shiftData.shifts.filter((shift: OpenWaiterShift) => shift.status === "open");
        setOpenShifts(liveShifts);
        setSelectedShiftId(liveShifts[0]?.id ?? "");
        setRemoteMode(true);
        setSelectedTable((current) => tables.some((table) => table.id === current) ? current : (tables[0]?.id ?? current));
        setStorageReady(true);
      } catch { loadLocal(); }
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!storageReady || remoteMode) return;
    try { window.localStorage.setItem("corfu-digital-erp-pda-orders-v1", JSON.stringify(orders)); } catch { /* browser storage may be disabled */ }
  }, [orders, storageReady]);

  const availableTableIds = remoteMode ? serviceTables.map((table) => table.id) : demoTableIds;
  const tableIds = [...availableTableIds].sort((a, b) => {
    const aIndex = layoutOrder.indexOf(a);
    const bIndex = layoutOrder.indexOf(b);
    return (aIndex < 0 ? availableTableIds.indexOf(a) : aIndex) - (bIndex < 0 ? availableTableIds.indexOf(b) : bIndex);
  });
  const activeOrder = orders[selectedTable] ?? emptyOrder(selectedTable);
  const itemCount = activeOrder.lines.reduce((sum, line) => sum + line.quantity, 0);
  const pendingCount = activeOrder.lines.reduce((sum, line) => sum + Math.max(0, line.quantity - line.sentQuantity), 0);
  const subtotal = activeOrder.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const categories = useMemo(() => remoteMode ? [...new Set(menuItems.map((item) => item.category))] : demoCategories, [menuItems, remoteMode]);
  const filteredMenu = useMemo(() => menuItems.filter((item) => item.available && item.category === selectedCategory && item.name.toLowerCase().includes(search.toLowerCase())), [menuItems, selectedCategory, search]);
  const tableLabel = (tableId: string) => serviceTables.find((table) => table.id === tableId)?.code ?? tableId;
  const beginLayoutEdit = () => { setLayoutBeforeEdit(tableIds); setLayoutOrder(tableIds); setEditingLayout(true); };
  const cancelLayoutEdit = () => { setLayoutOrder(layoutBeforeEdit); setEditingLayout(false); setDraggedTable(null); };
  const saveLayout = async () => {
    try {
      if (remoteMode) {
        const response = await apiFetch("/api/restaurant/tables", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ tableIds }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "The floor layout could not be saved.");
      } else {
        window.localStorage.setItem("corfu-digital-erp-pda-layout-v1", JSON.stringify(tableIds));
      }
      setEditingLayout(false);
      setDraggedTable(null);
      setMessage("Floor layout saved");
      window.setTimeout(() => setMessage(""), 2400);
    } catch (error) { setMessage(error instanceof Error ? error.message : "The floor layout could not be saved."); }
  };
  const dropTable = (target: string) => {
    if (!draggedTable || draggedTable === target) return;
    const reordered = [...tableIds];
    const from = reordered.indexOf(draggedTable);
    const to = reordered.indexOf(target);
    if (from < 0 || to < 0) return;
    reordered.splice(from, 1);
    reordered.splice(to, 0, draggedTable);
    setLayoutOrder(reordered);
    setDraggedTable(null);
  };
  const refreshRemoteOrders = async () => {
    const response = await apiFetch("/api/restaurant/orders", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Orders could not be refreshed.");
    setOrders(Object.fromEntries(data.orders.map((order: { id: string; tableId: string; guestCount: number; status: RestaurantOrderStatus; kitchenNote: string | null; lines: RestaurantOrderLine[]; openedAt: string }) => [order.tableId, {
      id: order.id, organizationId: "live", branchId: "live", createdAt: order.openedAt, updatedAt: order.openedAt,
      sector: "hospitality" as const, tableId: order.tableId, guestCount: Number(order.guestCount), lines: order.lines,
      kitchenNote: order.kitchenNote, status: order.status, ticketReference: null,
    } satisfies RestaurantOrder])));
  };
  const persistOrderDetails = async (details: Record<string, unknown>) => {
    if (!remoteMode) return;
    const order = orders[selectedTable];
    if (!order) return;
    try {
      const response = await apiFetch(`/api/restaurant/orders/${order.id}/items`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(details) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Order details could not be saved.");
      await refreshRemoteOrders();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Order details could not be saved."); }
  };
  const saveOrder = (next: RestaurantOrder) => setOrders((current) => ({ ...current, [selectedTable]: { ...next, updatedAt: new Date().toISOString() } }));
  const changeGuestCount = (amount: number) => {
    const guestCount = Math.max(1, Math.min(20, activeOrder.guestCount + amount));
    saveOrder({ ...activeOrder, guestCount });
    if (remoteMode && orders[selectedTable]) void persistOrderDetails({ guestCount });
  };
  const addItem = async (item: RestaurantMenuItem) => {
    if (remoteMode) {
      try {
        const existingOrder = orders[selectedTable];
        const response = existingOrder
          ? await apiFetch(`/api/restaurant/orders/${existingOrder.id}/items`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: [{ catalogItemId: item.id, quantity: 1 }] }) })
          : await apiFetch("/api/restaurant/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tableId: selectedTable, guestCount: activeOrder.guestCount, kitchenNote: activeOrder.kitchenNote, shiftId: selectedShiftId || undefined, items: [{ catalogItemId: item.id, quantity: 1 }] }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "The item could not be added.");
        await refreshRemoteOrders();
      } catch (error) { setMessage(error instanceof Error ? error.message : "The item could not be added."); }
      return;
    }
    const existing = activeOrder.lines.find((line) => line.itemId === item.id);
    const lines: RestaurantOrderLine[] = existing
      ? activeOrder.lines.map((line) => line.itemId === item.id ? { ...line, quantity: line.quantity + 1 } : line)
      : [...activeOrder.lines, { id: `${selectedTable}-${item.id}`, itemId: item.id, name: item.name, unitPrice: item.unitPrice, quantity: 1, sentQuantity: 0, note: "" }];
    saveOrder({ ...activeOrder, lines, status: "draft" });
  };
  const changeQuantity = (line: RestaurantOrderLine, amount: number) => {
    if (remoteMode) {
      if (amount < 0) return;
      const item = menuItems.find((candidate) => candidate.id === line.itemId);
      if (item) void addItem(item);
      return;
    }
    const lines = activeOrder.lines.map((item) => item.id === line.id ? { ...item, quantity: item.quantity + amount, sentQuantity: Math.min(item.sentQuantity, item.quantity + amount) } : item).filter((item) => item.quantity > 0);
    saveOrder({ ...activeOrder, lines, status: "draft" });
  };
  const updateLineNote = (line: RestaurantOrderLine, note: string) => saveOrder({ ...activeOrder, lines: activeOrder.lines.map((item) => item.id === line.id ? { ...item, note } : item), status: "draft" });
  const setStatus = async (status: RestaurantOrderStatus) => {
    if (remoteMode) {
      if (status === "paid") { setMessage("Payment recording is not configured for this workspace."); return; }
      const order = orders[selectedTable];
      if (!order) return;
      try {
        const response = status === "sent_to_kitchen"
          ? await apiFetch(`/api/restaurant/orders/${order.id}/send`, { method: "POST" })
          : await apiFetch(`/api/restaurant/orders/${order.id}/status`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "The order could not be updated.");
        await refreshRemoteOrders();
        setMessage(status === "sent_to_kitchen" ? "Order sent to kitchen and bar" : "Bill requested for this table");
        window.setTimeout(() => setMessage(""), 2600);
      } catch (error) { setMessage(error instanceof Error ? error.message : "The order could not be updated."); }
      return;
    }
    if (status === "sent_to_kitchen" && !pendingCount) return;
    if (status === "bill_requested" && pendingCount) return;
    if (status === "paid" && activeOrder.status !== "bill_requested") return;
    const lines = status === "sent_to_kitchen"
      ? activeOrder.lines.map((line) => ({ ...line, sentQuantity: line.quantity }))
      : activeOrder.lines;
    saveOrder({ ...activeOrder, lines, status, ticketReference: status === "sent_to_kitchen" && !activeOrder.ticketReference ? `K-${Date.now().toString().slice(-5)}` : activeOrder.ticketReference });
    const text = status === "sent_to_kitchen" ? "Order sent to kitchen and bar" : status === "bill_requested" ? "Bill requested for this table" : "Table marked paid · demo only";
    setMessage(text); window.setTimeout(() => setMessage(""), 2600);
  };
  const recordPayment = async (method: "cash" | "card_terminal") => {
    if (!remoteMode) { setStatus("paid"); return; }
    const order = orders[selectedTable];
    if (!order) return;
    try {
      const response = await apiFetch(`/api/restaurant/orders/${order.id}/payment`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ method, amount: subtotal }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Payment could not be recorded.");
      await refreshRemoteOrders();
      setMessage(method === "cash" ? "Cash payment recorded in this waiter's shift" : "Card terminal payment recorded");
      window.setTimeout(() => setMessage(""), 2800);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Payment could not be recorded."); }
  };
  const openNewOrder = () => {
    setOrders((current) => {
      const next = { ...current };
      delete next[selectedTable];
      return next;
    });
  };
  const tableState = (tableId: string): RestaurantOrderStatus | "free" => orders[tableId]?.status ?? "free";

  return <main className={styles.pdaShell}>
    <header className={styles.header}>
      <button className={styles.backButton} onClick={onBack} aria-label="Back to hospitality overview"><ArrowLeft size={17}/></button>
      <div className={styles.brandIcon}><Utensils size={17}/></div>
      <div className={styles.brandText}><strong>Floor PDA</strong><small>Corfu Digital · Main floor</small></div>
      <div className={styles.serviceBadge}><i/> SERVICE LIVE</div>
      <button className={styles.profile} aria-label="Waiter profile">EL</button>
    </header>

    <div className={styles.workspace}>
      <section className={styles.leftPane}>
        <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>TABLE SERVICE</span><h1>Take an order<span>.</span></h1></div><div className={styles.shiftLabel}>{remoteMode ? <><Clock3 size={14}/><select aria-label="Waiter cash shift" value={selectedShiftId} onChange={(event) => setSelectedShiftId(event.target.value)}><option value="">Select open waiter shift</option>{openShifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.waiter_name ?? shift.register_name}</option>)}</select></> : <><Clock3 size={14}/> Lunch · 12:00–16:00</>}</div></div>
        <section className={styles.tablePanel}>
          <div className={styles.panelTitle}><div><h2>Choose a table</h2><p>{editingLayout ? "Drag tables into your preferred order" : "Terrace, garden and bar seats"}</p></div><div className={styles.layoutActions}>{editingLayout ? <><button className={styles.floorButton} onClick={cancelLayoutEdit}>Cancel</button><button className={styles.floorButton} onClick={() => void saveLayout()}><Check size={13}/> Save layout</button></> : canEditLayout && <button className={styles.floorButton} onClick={beginLayoutEdit}><GripVertical size={13}/> Arrange tables</button>}</div></div>
          <div className={styles.tableGrid}>{tableIds.map((tableId, index) => {
      const state = tableState(tableId);
            return <button key={tableId} draggable={editingLayout} onDragStart={() => setDraggedTable(tableId)} onDragOver={(event) => { if (editingLayout) event.preventDefault(); }} onDrop={() => editingLayout && dropTable(tableId)} onDragEnd={() => setDraggedTable(null)} className={`${styles.tableTile} ${selectedTable === tableId ? styles.tableSelected : ""} ${state === "free" ? styles.tableFree : state === "bill_requested" ? styles.tableBill : ""} ${editingLayout ? styles.tableDragging : ""}`} onClick={() => { if (!editingLayout) { setSelectedTable(tableId); setShowCart(false); } }}>
              <span className={styles.tableNumber}>{tableLabel(tableId)}</span><small>{remoteMode ? serviceTables.find((table) => table.id === tableId)?.section ?? "Floor" : tableId.startsWith("B") ? "Bar" : Number(tableId.slice(1)) <= 4 ? "Terrace" : "Garden"}</small>
              <b>{state === "free" || state === "paid" ? "Available" : state === "bill_requested" ? "Bill asked" : state === "draft" ? "Taking order" : "In service"}</b>
              {state !== "free" && state !== "paid" && orders[tableId] && <i>{orders[tableId]!.lines.reduce((sum, line) => sum + line.quantity, 0)} items</i>}
            </button>;
          })}</div>
          <div className={styles.tableLegend}><span><i className={styles.legendFree}/>Available</span><span><i className={styles.legendActive}/>In service</span><span><i className={styles.legendBill}/>Bill requested</span></div>
        </section>

        <section className={styles.menuPanel}>
          <div className={styles.panelTitle}><div><span className={styles.eyebrow}>MENU</span><h2>Add items <em>· {tableLabel(selectedTable)}</em></h2></div><label className={styles.searchBox}><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a dish or drink"/><kbd>⌘ K</kbd></label></div>
          <div className={styles.categoryRail}>{categories.map((category) => <button key={category} className={selectedCategory === category ? styles.categoryActive : ""} onClick={() => setSelectedCategory(category)}>{category}</button>)}</div>
          <div className={styles.menuGrid}>{filteredMenu.map((item) => <button className={styles.menuItem} key={item.id} onClick={() => addItem(item)}>{item.imageUrl ? <img className={styles.itemImage} src={item.imageUrl} alt=""/> : <span className={styles.itemIcon}>{item.kitchenStation === "bar" ? <Wine size={16}/> : <ChefHat size={16}/>}</span>}<span className={styles.itemDescription}><b>{item.name}</b><small>{item.kitchenStation === "bar" ? "BAR" : "KITCHEN"}</small></span><strong>{euro(item.unitPrice)}</strong><i><Plus size={14}/></i></button>)}</div>
          {!filteredMenu.length && <div className={styles.noItems}>No items found in {selectedCategory.toLowerCase()}.</div>}
        </section>
      </section>

      <aside className={`${styles.orderPanel} ${showCart ? styles.cartOpen : ""}`}>
        <div className={styles.orderHeading}><div><span className={styles.eyebrow}>CURRENT ORDER</span><h2>{tableLabel(selectedTable)} <span>·</span> {itemCount} items</h2></div><button className={styles.closeCart} onClick={() => setShowCart(false)} aria-label="Close order"><X size={18}/></button><span className={`${styles.orderStatus} ${activeOrder.status === "bill_requested" ? styles.billStatus : ""}`}><i/>{statusLabels[activeOrder.status]}</span></div>
        <div className={styles.guestControl}><span>Guests at table</span><div><button onClick={() => changeGuestCount(-1)} aria-label="Remove guest"><Minus size={13}/></button><b>{activeOrder.guestCount}</b><button onClick={() => changeGuestCount(1)} aria-label="Add guest"><Plus size={13}/></button></div></div>
        <div className={styles.orderLines}>
          {activeOrder.lines.length ? activeOrder.lines.map((line) => <article className={styles.orderLine} key={line.id}><div className={styles.lineTop}><div><b>{line.name}</b><small>{euro(line.unitPrice)} each{line.sentQuantity > 0 ? ` · ${line.sentQuantity} sent` : " · Not sent"}</small></div><strong>{euro(line.unitPrice * line.quantity)}</strong></div><div className={styles.lineBottom}><div className={styles.quantity}><button disabled={remoteMode || line.quantity <= line.sentQuantity} onClick={() => changeQuantity(line, -1)} aria-label={`Remove one ${line.name}`}><Minus size={12}/></button><b>{line.quantity}</b><button onClick={() => changeQuantity(line, 1)} aria-label={`Add one ${line.name}`}><Plus size={12}/></button></div><input value={line.note} onChange={(event) => updateLineNote(line, event.target.value)} onBlur={() => remoteMode && void persistOrderDetails({ lineNotes: [{ id: line.id, note: line.note }] })} placeholder="Item note · no salt, allergy…"/></div></article>) : <div className={styles.emptyCart}><span><ShoppingBag size={21}/></span><b>Ready for the first item</b><p>Pick a dish or drink from the menu. It will appear here before you send it.</p></div>}
        </div>
        <label className={styles.kitchenNote}><span><Sparkles size={13}/> Note for kitchen / bar</span><textarea value={activeOrder.kitchenNote ?? ""} onChange={(event) => saveOrder({ ...activeOrder, kitchenNote: event.target.value })} onBlur={() => remoteMode && Boolean(orders[selectedTable]) && void persistOrderDetails({ kitchenNote: activeOrder.kitchenNote })} placeholder="Allergies, timing, split courses…" rows={2}/></label>
        <div className={styles.billSummary}><div><span>Subtotal</span><b>{euro(subtotal)}</b></div><div className={styles.taxNote}>Prices include applicable VAT · demo menu</div></div>
        <div className={styles.orderActions}>
          {activeOrder.status === "paid" ? <button className={styles.sendButton} onClick={openNewOrder}><CirclePlus size={16}/> Start next order</button> : activeOrder.status === "bill_requested" ? remoteMode ? <><button className={styles.secondaryButton} onClick={() => void recordPayment("cash")}><Check size={16}/> Record cash paid · {euro(subtotal)}</button><button className={styles.secondaryButton} onClick={() => void recordPayment("card_terminal")}><Check size={16}/> Record card paid · {euro(subtotal)}</button></> : <button className={styles.secondaryButton} onClick={() => setStatus("paid")}><Check size={16}/> Mark paid · demo</button> : <><button className={styles.secondaryButton} onClick={() => setStatus("bill_requested")} disabled={!itemCount || pendingCount > 0}><ReceiptText size={16}/> Request bill</button><button className={styles.sendButton} onClick={() => setStatus("sent_to_kitchen")} disabled={!pendingCount}><Send size={15}/>{pendingCount ? ` Send ${pendingCount} new item${pendingCount === 1 ? "" : "s"}` : " All items sent"} <span>· {euro(subtotal)}</span></button></>}
        </div>
        <p className={styles.localNotice}>{remoteMode ? "Live service · shared workspace" : "Saved on this device · connect a shared database before using live service."}</p>
      </aside>
    </div>

    <button className={styles.mobileCart} onClick={() => setShowCart(true)}><span><ShoppingBag size={17}/>{itemCount} items</span><b>View order · {euro(subtotal)}</b></button>
    <nav className={styles.bottomNav}><button className={styles.navActive}><Utensils size={16}/> Tables</button><button onClick={() => setShowCart(true)}><ShoppingBag size={16}/> Order {itemCount > 0 && <i>{itemCount}</i>}</button><button onClick={() => setMessage("Kitchen tickets appear here once connected to a shared kitchen display.")}><ChefHat size={16}/> Kitchen</button><button onClick={onBack}><Coffee size={16}/> Overview</button></nav>
    {message && <div className={styles.toast}><Check size={15}/>{message}<button aria-label="Dismiss" onClick={() => setMessage("")}>×</button></div>}
  </main>;
}
