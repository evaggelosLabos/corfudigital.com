"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Banknote, Check, Clock3, Plus, UserRound, Wallet } from "lucide-react";
import styles from "./RestaurantShifts.module.css";

type Waiter = { id: string; display_name: string; phone?: string | null; user_id?: string | null };
type Register = { id: string; name: string; register_code?: string };
type Shift = { id: string; waiter_id: string | null; waiter_name: string | null; register_id: string; register_name: string; status: "open" | "closed" | "reconciled"; opening_float: string; current_cash: string; expected_cash: string | null; counted_cash: string | null; cash_variance: string | null; opened_at: string; closed_at: string | null; closing_note: string | null };

const euro = (value: string | number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(Number(value));
const demoWaiters: Waiter[] = [
  { id: "demo-waiter-1", display_name: "Eleni Papadopoulou", phone: "" },
  { id: "demo-waiter-2", display_name: "Nikos Georgiou", phone: "" },
  { id: "demo-waiter-3", display_name: "Maria Dimitriou", phone: "" },
];
const demoRegister: Register = { id: "demo-register", name: "Main register", register_code: "MAIN" };

export function RestaurantShifts({ onBack }: { onBack: () => void }) {
  const [waiters, setWaiters] = useState<Waiter[]>(demoWaiters);
  const [registers, setRegisters] = useState<Register[]>([demoRegister]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [remote, setRemote] = useState(false);
  const [canManageStaff, setCanManageStaff] = useState(true);
  const [waiterId, setWaiterId] = useState(demoWaiters[0]!.id);
  const [registerId, setRegisterId] = useState(demoRegister.id);
  const [openingFloat, setOpeningFloat] = useState("100");
  const [cashAmount, setCashAmount] = useState("");
  const [closingCash, setClosingCash] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await apiFetch("/api/restaurant/shifts", { cache: "no-store" });
        if (!response.ok) throw new Error("local demo mode");
        const data = await response.json();
        const sessionResponse = await apiFetch("/api/session", { cache: "no-store" });
        const session = sessionResponse.ok ? await sessionResponse.json() : { role: "staff" };
        if (!active) return;
        const manageable = ["owner", "admin", "manager"].includes(session.role);
        const visibleWaiters = session.role === "waiter" ? data.waiters.filter((waiter: Waiter) => waiter.user_id === session.userId) : data.waiters;
        setCanManageStaff(manageable);
        setWaiters(visibleWaiters);
        setRegisters(data.registers);
        setShifts(data.shifts);
        setWaiterId(visibleWaiters[0]?.id ?? "");
        setRegisterId(data.registers[0]?.id ?? "");
        setRemote(true);
      } catch {
        try {
          const saved = window.localStorage.getItem("corfu-digital-erp-restaurant-shifts-v1");
          if (saved && active) setShifts(JSON.parse(saved) as Shift[]);
        } catch { /* start with an empty local shift list */ }
      }
    })();
    return () => { active = false; };
  }, []);

  const refresh = async () => {
    const response = await apiFetch("/api/restaurant/shifts", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not refresh shifts.");
    setWaiters(data.waiters); setRegisters(data.registers); setShifts(data.shifts);
  };
  const announce = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(""), 2800); };
  const saveLocal = (next: Shift[]) => {
    setShifts(next);
    try { window.localStorage.setItem("corfu-digital-erp-restaurant-shifts-v1", JSON.stringify(next)); } catch { /* local storage unavailable */ }
  };
  const addWaiter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (remote) {
      const response = await apiFetch("/api/restaurant/staff", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName: name, phone: newPhone, jobCategory: "waiter" }) });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Waiter could not be added."); return; }
      await refresh();
    } else {
      const next = { id: `demo-waiter-${Date.now()}`, display_name: name, phone: newPhone };
      setWaiters((current) => [...current, next]); setWaiterId(next.id);
    }
    setNewName(""); setNewPhone(""); announce("Waiter added to the team.");
  };
  const openShift = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(openingFloat);
    const waiter = waiters.find((item) => item.id === waiterId);
    const register = registers.find((item) => item.id === registerId);
    if (!waiter || !register || !Number.isFinite(amount) || amount < 0) return;
    if (remote) {
      const response = await apiFetch("/api/restaurant/shifts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ waiterId, registerId, openingFloat: amount }) });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Shift could not be opened."); return; }
      await refresh();
    } else {
      if (shifts.some((shift) => shift.waiter_id === waiterId && shift.status === "open")) { announce("This waiter already has an open shift."); return; }
      const next: Shift = { id: `demo-shift-${Date.now()}`, waiter_id: waiterId, waiter_name: waiter.display_name, register_id: registerId, register_name: register.name, status: "open", opening_float: amount.toFixed(2), current_cash: amount.toFixed(2), expected_cash: null, counted_cash: null, cash_variance: null, opened_at: new Date().toISOString(), closed_at: null, closing_note: null };
      saveLocal([next, ...shifts]);
    }
    announce(`Shift opened for ${waiter.display_name}.`);
  };
  const recordCash = async (shift: Shift, movementType: "cash_in" | "cash_out" | "cash_drop") => {
    const amount = Number(cashAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (remote) {
      const response = await apiFetch(`/api/restaurant/shifts/${shift.id}/cash`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ movementType, amount, note: movementType === "cash_drop" ? "Cash drop" : movementType === "cash_in" ? "Cash received" : "Cash paid out" }) });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Cash movement could not be recorded."); return; }
      await refresh();
    } else {
      const direction = movementType === "cash_in" ? 1 : -1;
      saveLocal(shifts.map((item) => item.id === shift.id ? { ...item, current_cash: (Number(item.current_cash) + direction * amount).toFixed(2) } : item));
    }
    setCashAmount(""); announce(`${euro(amount)} cash movement recorded.`);
  };
  const closeShift = async (shift: Shift) => {
    const countedCash = Number(closingCash[shift.id] ?? shift.current_cash);
    if (!Number.isFinite(countedCash) || countedCash < 0) return;
    if (remote) {
      const response = await apiFetch(`/api/restaurant/shifts/${shift.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ countedCash }) });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Shift could not be closed."); return; }
      await refresh();
    } else {
      saveLocal(shifts.map((item) => item.id === shift.id ? { ...item, status: "closed", expected_cash: item.current_cash, counted_cash: countedCash.toFixed(2), cash_variance: (countedCash - Number(item.current_cash)).toFixed(2), closed_at: new Date().toISOString() } : item));
    }
    announce("Shift closed and cash variance recorded.");
  };

  const openShifts = shifts.filter((shift) => shift.status === "open");
  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to hospitality overview"><ArrowLeft size={17}/></button><span className={styles.logo}><Wallet size={17}/></span><div><b>Waiters & shifts</b><small>Individual shift and cash control</small></div><span className={styles.live}>{remote ? "SHARED SERVICE" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.intro}><div><span className={styles.kicker}>RESTAURANT OPERATIONS</span><h1>Each waiter,<br/>their own till.</h1><p>Open a personal shift, track cash movements and close against the counted drawer.</p></div><div className={styles.metric}><span>Open shifts</span><b>{openShifts.length}</b><small>across this branch</small></div></section>
      <section className={styles.columns}>
        <div className={styles.panel}><div className={styles.panelTitle}><div><h2>Start a waiter shift</h2><p>Each waiter gets a separate cash balance.</p></div><Clock3 size={17}/></div>
          <form className={styles.form} onSubmit={openShift}><label>Waiter<select required value={waiterId} onChange={(event) => setWaiterId(event.target.value)}>{waiters.map((waiter) => <option value={waiter.id} key={waiter.id}>{waiter.display_name}</option>)}</select></label><label>Cash register<select required value={registerId} onChange={(event) => setRegisterId(event.target.value)}>{registers.map((register) => <option value={register.id} key={register.id}>{register.name}</option>)}</select></label><label>Opening float (€)<input type="number" min="0" step="0.01" value={openingFloat} onChange={(event) => setOpeningFloat(event.target.value)}/></label><button className={styles.primary} disabled={!waiters.length || !registers.length}><Plus size={15}/> Open shift</button></form>
          {canManageStaff && <form className={styles.addWaiter} onSubmit={addWaiter}><b>Add waiter to team</b><div><input required value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Waiter name"/><input value={newPhone} onChange={(event) => setNewPhone(event.target.value)} placeholder="Phone (optional)"/><button aria-label="Add waiter"><Plus size={16}/></button></div><small>New staff profiles need a user login linked before the waiter can sign in personally.</small></form>}
        </div>
        <div className={styles.panel}><div className={styles.panelTitle}><div><h2>Waiter cash</h2><p>Live balance and shift close for each person.</p></div><Banknote size={17}/></div>
          <div className={styles.shiftList}>{shifts.length ? shifts.map((shift) => <article className={styles.shift} key={shift.id}><div className={styles.shiftTop}><span className={styles.waiterAvatar}><UserRound size={15}/></span><div className={styles.waiterInfo}><b>{shift.waiter_name ?? "Unassigned shift"}</b><small>{shift.register_name} · {new Date(shift.opened_at).toLocaleString("el-GR", { dateStyle: "medium", timeStyle: "short" })}</small></div><span className={shift.status === "open" ? styles.open : styles.closed}>{shift.status === "open" ? "OPEN" : "CLOSED"}</span></div><div className={styles.cashLine}><span>Opening float <b>{euro(shift.opening_float)}</b></span><strong>{euro(shift.status === "open" ? shift.current_cash : shift.expected_cash ?? shift.current_cash)}</strong></div>
            {shift.status === "open" ? <><div className={styles.cashTools}><input aria-label="Cash amount" type="number" min="0.01" step="0.01" placeholder="Amount €" value={cashAmount} onChange={(event) => setCashAmount(event.target.value)}/><button onClick={() => void recordCash(shift, "cash_in")}>Cash in</button><button onClick={() => void recordCash(shift, "cash_out")}>Cash out</button><button onClick={() => void recordCash(shift, "cash_drop")}>Drop</button></div><div className={styles.closeTools}><label>Counted drawer (€)<input type="number" min="0" step="0.01" value={closingCash[shift.id] ?? shift.current_cash} onChange={(event) => setClosingCash((current) => ({ ...current, [shift.id]: event.target.value }))}/></label><button onClick={() => void closeShift(shift)}><Check size={14}/> Close & reconcile</button></div></> : <div className={styles.variance}><span>Counted {euro(shift.counted_cash ?? "0")}</span><b className={Number(shift.cash_variance ?? 0) === 0 ? styles.zeroVariance : styles.nonzeroVariance}>Variance {euro(shift.cash_variance ?? "0")}</b></div>}
          </article>) : <div className={styles.empty}><Wallet size={21}/><b>No waiter shifts yet</b><span>Open a shift above to start tracking an individual cash drawer.</span></div>}</div>
        </div>
      </section>
      <p className={styles.note}>Cash movements and closing variances are audited in the shared workspace. This records drawer activity; it does not issue a fiscal receipt.</p>
    </div>
    {notice && <div className={styles.toast}><Check size={15}/>{notice}<button onClick={() => setNotice("")}>×</button></div>}
  </main>;
}
