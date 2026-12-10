"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, CarFront, Check, Clock3, Copy, ExternalLink, MapPin, Navigation, Plus, RefreshCw, ShieldCheck, Smartphone, X } from "lucide-react";
import styles from "./FleetTracking.module.css";

type Driver = { id: string; display_name: string };
type Vehicle = { id: string; registration: string; make: string | null; model: string | null; passenger_capacity: number };
type Device = { id: string; driver_name: string; registration: string; redeemed_at: string | null; pairing_expires_at: string; token_expires_at: string | null; last_seen_at: string | null; revoked_at: string | null };
type Position = { vehicle_id: string; registration: string; make: string | null; model: string | null; driver_name: string | null; last_seen_at: string | null; latitude: number | null; longitude: number | null; recorded_at: string | null };
type ApiData = { drivers: Driver[]; vehicles: Vehicle[]; devices: Device[] };

function ageLabel(value: string | null) {
  if (!value) return "Δεν έχει σταλεί θέση";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "Μόλις τώρα";
  if (minutes < 60) return "Πριν από " + minutes + "΄";
  return "Πριν από " + Math.floor(minutes / 60) + " ώρ.";
}
function vehicleLabel(v: Pick<Vehicle, "make" | "model" | "registration">) { return [v.make,v.model,v.registration].filter(Boolean).join(" · "); }

export function FleetTracking({ onBack }: { onBack: () => void }) {
  const [data,setData] = useState<ApiData>({drivers:[],vehicles:[],devices:[]});
  const [positions,setPositions] = useState<Position[]>([]);
  const [driverId,setDriverId] = useState("");
  const [vehicleId,setVehicleId] = useState("");
  const [pairing,setPairing] = useState<{pairingId:string;code:string;expiresAt:string}|null>(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [copied,setCopied] = useState(false);
  const [updatedAt,setUpdatedAt] = useState("");

  const reload = useCallback(async () => {
    try {
      const [dr,lr] = await Promise.all([apiFetch("/api/fleet/devices",{cache:"no-store"}),apiFetch("/api/fleet/locations",{cache:"no-store"})]);
      const d = await dr.json() as ApiData & {error?:string};
      const l = await lr.json() as {vehicles?:Position[];error?:string;fetchedAt?:string};
      if (!dr.ok) throw new Error(d.error ?? "Δεν ήταν δυνατή η φόρτωση οδηγών και οχημάτων.");
      if (!lr.ok) throw new Error(l.error ?? "Δεν ήταν δυνατή η φόρτωση θέσεων.");
      setData(d);setPositions(l.vehicles ?? []);setUpdatedAt(l.fetchedAt ?? new Date().toISOString());setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Δεν ήταν δυνατή η σύνδεση με το ERP."); }
  },[]);
  useEffect(()=>{void reload();const timer=window.setInterval(()=>void reload(),30_000);return()=>window.clearInterval(timer)},[reload]);
  const liveCount = useMemo(()=>positions.filter(p=>p.recorded_at && Date.now()-new Date(p.recorded_at).getTime()<5*60_000).length,[positions,updatedAt]);

  const createPairing = async (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();setBusy(true);setError("");setPairing(null);
    try {
      const response=await apiFetch("/api/fleet/devices",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({driverId,vehicleId})});
      const result=await response.json() as {pairingId?:string;code?:string;expiresAt?:string;error?:string};
      if(!response.ok||!result.code||!result.pairingId||!result.expiresAt)throw new Error(result.error??"Δεν δημιουργήθηκε κωδικός σύνδεσης.");
      setPairing({pairingId:result.pairingId,code:result.code,expiresAt:result.expiresAt});await reload();
    }catch(e){setError(e instanceof Error?e.message:"Δεν ήταν δυνατή η δημιουργία κωδικού.");}finally{setBusy(false)}
  };
  const revoke = async (pairingId:string) => {
    if(!window.confirm("Να διακοπεί η πρόσβαση αυτής της συσκευής;"))return;
    setBusy(true);
    try {const response=await apiFetch("/api/fleet/devices",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({pairingId})});const result=await response.json() as {error?:string};if(!response.ok)throw new Error(result.error??"Η πρόσβαση δεν διακόπηκε.");await reload();}
    catch(e){setError(e instanceof Error?e.message:"Η πρόσβαση δεν διακόπηκε.");}finally{setBusy(false)}
  };
  const copyCode = async () => {if(!pairing)return;try{await navigator.clipboard.writeText(pairing.code);setCopied(true);window.setTimeout(()=>setCopied(false),1800)}catch{setError("Η αντιγραφή δεν είναι διαθέσιμη σε αυτόν τον browser.")}};

  return <main className={styles.shell}>
    <header className={styles.header}><button className={styles.back} onClick={onBack} aria-label="Πίσω στο workspace"><ArrowLeft size={18}/></button><div className={styles.brandIcon}>CD</div><div className={styles.headerCopy}><b>Corfu Digital</b><span>Fleet & crew</span></div><div className={styles.headerSpacer}/><button className={styles.refresh} onClick={()=>void reload()} disabled={busy}><RefreshCw size={15}/> Ανανέωση</button></header>
    <div className={styles.content}>
      <div className={styles.heading}><div><div className={styles.eyebrow}><span/> LIVE FLEET</div><h1>Θέσεις οχημάτων</h1><p>Δες πού βρίσκονται τα οχήματα και σύνδεσε το κινητό κάθε οδηγού με ασφαλή κωδικό.</p></div><div className={styles.liveBadge}><i/> {liveCount} {liveCount===1?"όχημα":"οχήματα"} με πρόσφατη θέση</div></div>
      {error&&<div className={styles.error}><X size={16}/><span>{error}</span><button aria-label="Κλείσιμο" onClick={()=>setError("")}><X size={15}/></button></div>}
      {pairing&&<section className={styles.pairReveal}><div className={styles.pairIcon}><Smartphone size={20}/></div><div className={styles.pairCopy}><b>Ο κωδικός είναι έτοιμος</b><span>Δώσε τον στον οδηγό. Ισχύει έως {new Date(pairing.expiresAt).toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"})} και χρησιμοποιείται μία φορά.</span><code>{pairing.code}</code></div><button className={styles.copy} onClick={()=>void copyCode()}>{copied?<Check size={16}/>:<Copy size={16}/>} {copied?"Αντιγράφηκε":"Αντιγραφή"}</button></section>}
      <div className={styles.grid}>
        <section className={styles.card}>
          <div className={styles.cardHeading}><span className={styles.cardIcon}><Smartphone size={18}/></span><div><h2>Σύνδεση οδηγού</h2><p>Δημιούργησε προσωρινό κωδικό για το APK.</p></div></div>
          <form onSubmit={createPairing} className={styles.form}>
            <label>Οδηγός<select required value={driverId} onChange={e=>setDriverId(e.target.value)}><option value="">Επίλεξε οδηγό</option>{data.drivers.map(d=><option key={d.id} value={d.id}>{d.display_name}</option>)}</select></label>
            <label>Όχημα<select required value={vehicleId} onChange={e=>setVehicleId(e.target.value)}><option value="">Επίλεξε όχημα</option>{data.vehicles.map(v=><option key={v.id} value={v.id}>{vehicleLabel(v)}</option>)}</select></label>
            <button className={styles.primary} type="submit" disabled={busy||!driverId||!vehicleId}><Plus size={16}/> Δημιουργία κωδικού</button>
          </form>
          <div className={styles.privacy}><ShieldCheck size={16}/><span>Η θέση στέλνεται μόνο όταν ο οδηγός πατήσει «Έναρξη βάρδιας» στο κινητό.</span></div>
        </section>
        <section className={styles.card}>
          <div className={styles.cardHeading}><span className={styles.cardIcon}><MapPin size={18}/></span><div><h2>Τελευταίες θέσεις</h2><p>{updatedAt?"Ανανέωση "+new Date(updatedAt).toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"})+" · κάθε 30″":"Οι θέσεις ανανεώνονται αυτόματα."}</p></div></div>
          <div className={styles.locations}>{positions.map(p=>{
            const fresh=Boolean(p.recorded_at&&Date.now()-new Date(p.recorded_at).getTime()<5*60_000);
            const mapUrl=p.latitude!==null&&p.longitude!==null?"https://www.google.com/maps/search/?api=1&query="+p.latitude+","+p.longitude:null;
            return <article className={styles.locationRow} key={p.vehicle_id}><span className={styles.vehicleIcon}><CarFront size={18}/></span><div className={styles.locationCopy}><b>{p.registration}</b><span>{[p.make,p.model,p.driver_name].filter(Boolean).join(" · ")||"Δεν έχει αντιστοιχιστεί οδηγός"}</span><small className={fresh?styles.fresh:""}><Clock3 size={12}/>{ageLabel(p.recorded_at)}</small></div>{mapUrl?<a className={styles.mapLink} href={mapUrl} target="_blank" rel="noreferrer" aria-label={"Άνοιγμα θέσης "+p.registration+" στον χάρτη"}><Navigation size={16}/><span>{p.latitude?.toFixed(5)}, {p.longitude?.toFixed(5)}</span><ExternalLink size={13}/></a>:<span className={styles.noLocation}>Σε αναμονή GPS</span>}</article>
          })}{!positions.length&&!error&&<div className={styles.empty}><MapPin size={23}/><b>Δεν υπάρχουν οχήματα ακόμη</b><span>Πρόσθεσε οχήματα και οδηγούς στο ERP για να ξεκινήσει η σύνδεση.</span></div>}</div>
        </section>
      </div>
      <section className={styles.card}>
        <div className={styles.cardHeading}><span className={styles.cardIcon}><ShieldCheck size={18}/></span><div><h2>Συσκευές οδηγών</h2><p>Έλεγξε ποιες συσκευές έχουν συνδεθεί και ανακάλεσε πρόσβαση όποτε χρειάζεται.</p></div></div>
        <div className={styles.deviceList}>{data.devices.map(d=>{
          const valid=Boolean(d.token_expires_at&&new Date(d.token_expires_at)>new Date());
          const state=d.revoked_at?"Ανακλήθηκε":d.redeemed_at?valid?"Συνδεδεμένη":"Έληξε":new Date(d.pairing_expires_at)>new Date()?"Αναμονή σύνδεσης":"Έληξε";
          const usable=!d.revoked_at&&Boolean(d.redeemed_at)&&valid;
          return <article className={styles.deviceRow} key={d.id}><div className={styles.devicePerson}><span>{d.driver_name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</span><div><b>{d.driver_name}</b><small>{d.registration} · {d.last_seen_at?"τελευταία σύνδεση "+ageLabel(d.last_seen_at):"δεν έχει συνδεθεί ακόμη"}</small></div></div><span className={usable?styles.deviceActive:styles.deviceState}><i/>{state}</span>{usable&&<button className={styles.revoke} onClick={()=>void revoke(d.id)} disabled={busy}>Ανάκληση</button>}</article>
        })}{!data.devices.length&&!error&&<div className={styles.deviceEmpty}>Δεν έχουν συνδεθεί συσκευές οδηγών.</div>}</div>
      </section>
      <p className={styles.footnote}><MapPin size={13}/> Οι οδηγοί ξεκινούν και σταματούν την κοινοποίηση από το κινητό τους. Η θέση εμφανίζεται όσο υπάρχει GPS και σύνδεση στο internet.</p>
      <button className={styles.backLink} onClick={onBack}><ArrowLeft size={15}/> Επιστροφή στο workspace</button>
    </div>
  </main>;
}
