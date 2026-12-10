"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Building2, Check, CircleHelp, Copy, Hotel, Link2, MessageCircle, Plus, Send, Sparkles, Users, X } from "lucide-react";
import styles from "./PartnerMessaging.module.css";

type Partner = { id: string; partner_type: string; contact_name: string; organization_name: string; email: string | null; phone: string | null; is_active: boolean; last_message_at: string | null; last_message: string | null; message_count: number; partner_message_count: number };
type Message = { id: string; sender: "owner" | "partner" | "assistant"; sender_label: string; body: string; created_at: string };
const quickReplies = ["Έχουμε νέα κράτηση για αύριο. Μπορείτε να μας στείλετε τα στοιχεία;", "Μπορείτε να επιβεβαιώσετε την ώρα παραλαβής;", "Ο οδηγός και το όχημα είναι καθ’ οδόν."];
const kindNames: Record<string, string> = { hotel_reception: "Ρεσεψιόν ξενοδοχείου", travel_agency: "Πρακτορείο", business_contact: "Επαγγελματική επαφή", other: "Άλλη επαφή" };
const formatTime = (value: string | null) => value ? new Intl.DateTimeFormat("el-GR", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" }).format(new Date(value)) : "Νέα συνομιλία";
const apiPath = (path: string) => `${window.location.pathname.replace(/\/+$/, "")}${path}`;

export function PartnerMessaging() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [contactName, setContactName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [partnerType, setPartnerType] = useState("hotel_reception");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const endOfMessages = useRef<HTMLDivElement>(null);
  const selected = useMemo(() => partners.find(item => item.id === selectedId) ?? null, [partners, selectedId]);

  const loadPartners = useCallback(async () => {
    try {
      const response = await apiFetch(apiPath("/api/partners"), { cache: "no-store" });
      const data = await response.json() as { partners?: Partner[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Δεν ήταν δυνατή η φόρτωση συνεργατών.");
      setPartners(data.partners ?? []); setError("");
      setSelectedId(current => current && data.partners?.some(item => item.id === current) ? current : data.partners?.[0]?.id ?? "");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Δεν ήταν δυνατή η σύνδεση."); }
    finally { setLoading(false); }
  }, []);
  const loadMessages = useCallback(async (id: string) => {
    if (!id) { setMessages([]); return; }
    try {
      const response = await apiFetch(apiPath(`/api/partners/${id}/messages`), { cache: "no-store" });
      const data = await response.json() as { messages?: Message[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Τα μηνύματα δεν φορτώθηκαν.");
      setMessages(data.messages ?? []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Τα μηνύματα δεν φορτώθηκαν."); }
  }, []);
  useEffect(() => { void loadPartners(); const timer = window.setInterval(() => void loadPartners(), 15_000); return () => window.clearInterval(timer); }, [loadPartners]);
  useEffect(() => { void loadMessages(selectedId); const timer = window.setInterval(() => void loadMessages(selectedId), 5_000); return () => window.clearInterval(timer); }, [loadMessages, selectedId]);
  useEffect(() => { endOfMessages.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  const createPartner = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await apiFetch(apiPath("/api/partners"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contactName, organizationName, partnerType, email: email || null, phone: phone || null }) });
      const data = await response.json() as { id?: string; portalUrl?: string; error?: string };
      if (!response.ok || !data.id || !data.portalUrl) throw new Error(data.error ?? "Η συνομιλία δεν δημιουργήθηκε.");
      setInviteUrl(data.portalUrl); setSelectedId(data.id); setContactName(""); setOrganizationName(""); setEmail(""); setPhone(""); setShowNew(false); await loadPartners();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Η συνομιλία δεν δημιουργήθηκε."); }
    finally { setBusy(false); }
  };
  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!selected || !draft.trim()) return;
    setBusy(true); setError("");
    try {
      const response = await apiFetch(apiPath(`/api/partners/${selected.id}/messages`), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: draft.trim() }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Το μήνυμα δεν στάλθηκε.");
      setDraft(""); await Promise.all([loadMessages(selected.id), loadPartners()]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Το μήνυμα δεν στάλθηκε."); }
    finally { setBusy(false); }
  };
  const updatePartnerAccess = async (rotateInvite: boolean) => {
    if (!selected) return;
    if (rotateInvite && selected.is_active && !window.confirm("Ο προηγούμενος σύνδεσμος θα πάψει να λειτουργεί. Να δημιουργηθεί νέος;")) return;
    setBusy(true); setError("");
    try {
      const response = await apiFetch(apiPath(`/api/partners/${selected.id}`), { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ isActive: rotateInvite ? true : !selected.is_active, rotateInvite }) });
      const data = await response.json() as { portalUrl?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Η πρόσβαση δεν ενημερώθηκε.");
      if (data.portalUrl) setInviteUrl(data.portalUrl);
      await loadPartners();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Η πρόσβαση δεν ενημερώθηκε."); }
    finally { setBusy(false); }
  };
  const copyInvite = async () => { if (!inviteUrl) return; await navigator.clipboard.writeText(inviteUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1800); };

  return <main className={styles.page}>
    <header className={styles.heading}><div><div className={styles.kicker}><span/>CORFU DIGITAL · ΣΥΝΕΡΓΑΤΕΣ</div><h1>Partner chat<span>.</span></h1><p>Μιλήστε άμεσα με ξενοδοχεία, πρακτορεία και τους ανθρώπους που συνεργάζεστε.</p></div><button className={styles.addButton} onClick={() => setShowNew(value => !value)}><Plus size={17}/>{showNew ? "Κλείσιμο" : "Νέα επαφή"}</button></header>
    <div className={styles.hint}><Sparkles size={17}/><span><b>Ένα chat για κάθε συνεργάτη.</b> Στείλτε του τον ιδιωτικό σύνδεσμο και θα σας γράφει από κινητό ή υπολογιστή, χωρίς εγκατάσταση εφαρμογής.</span></div>
    {inviteUrl && <div className={styles.invite}><div><b>Η ιδιωτική πρόσκληση είναι έτοιμη</b><span>Στείλτε τον σύνδεσμο στον συνεργάτη. Εμφανίζεται μόνο τώρα.</span></div><button onClick={() => void copyInvite()}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Αντιγράφηκε" : "Αντιγραφή συνδέσμου"}</button><button className={styles.dismiss} aria-label="Κλείσιμο" onClick={() => setInviteUrl("")}><X size={17}/></button></div>}
    {error && <div className={styles.error}><CircleHelp size={17}/><span>{error}</span><button aria-label="Κλείσιμο" onClick={() => setError("")}><X size={16}/></button></div>}
    {showNew && <form className={styles.newContact} onSubmit={createPartner}><div className={styles.formTitle}><div><b>Προσθήκη συνεργάτη</b><span>Δημιουργείται ξεχωριστό ιδιωτικό chat.</span></div><button type="button" className={styles.iconButton} onClick={() => setShowNew(false)} aria-label="Κλείσιμο"><X size={17}/></button></div><div className={styles.formGrid}><label>Επαφή<input required minLength={2} maxLength={120} value={contactName} onChange={e => setContactName(e.target.value)} placeholder="π.χ. Μαρία Παπαδοπούλου"/></label><label>Επιχείρηση<input required minLength={2} maxLength={160} value={organizationName} onChange={e => setOrganizationName(e.target.value)} placeholder="π.χ. Hotel Corfu"/></label><label>Τύπος συνεργάτη<select value={partnerType} onChange={e => setPartnerType(e.target.value)}><option value="hotel_reception">Ρεσεψιόν ξενοδοχείου</option><option value="travel_agency">Πρακτορείο</option><option value="business_contact">Επαγγελματική επαφή</option><option value="other">Άλλο</option></select></label><label>Τηλέφωνο<input type="tel" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} placeholder="+30…"/></label><label className={styles.full}>Email<input type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="reception@hotel.gr"/></label></div><div className={styles.formActions}><span><Link2 size={15}/> Ο σύνδεσμος πρόσκλησης δημιουργείται μία φορά.</span><button disabled={busy} type="submit"><Plus size={16}/>Δημιουργία συνομιλίας</button></div></form>}
    <section className={styles.workspace}>
      <aside className={styles.inbox}><div className={styles.inboxHead}><div><b>Συνεργάτες</b><span>{partners.length} συνομιλίες</span></div><span className={styles.live}><i/>LIVE</span></div><div className={styles.list}>{loading && !partners.length ? <div className={styles.empty}>Φόρτωση συνομιλιών…</div> : partners.length ? partners.map(partner => <button key={partner.id} className={`${styles.partner} ${selectedId === partner.id ? styles.activePartner : ""}`} onClick={() => setSelectedId(partner.id)}><span className={styles.avatar}>{partner.partner_type === "hotel_reception" ? <Hotel size={19}/> : partner.partner_type === "travel_agency" ? <Building2 size={19}/> : <Users size={19}/>}</span><span className={styles.partnerInfo}><b>{partner.organization_name}</b><small>{partner.contact_name} · {kindNames[partner.partner_type] ?? "Συνεργάτης"}</small><span>{partner.last_message ?? "Η συνομιλία ξεκίνησε"}</span></span><span className={styles.partnerTime}>{formatTime(partner.last_message_at)}</span></button>) : <div className={styles.empty}><MessageCircle size={24}/><b>Ξεκινήστε από έναν συνεργάτη</b><span>Προσθέστε την πρώτη ρεσεψιόν ή το πρώτο πρακτορείο.</span><button onClick={() => setShowNew(true)}>Προσθήκη επαφής</button></div>}</div><div className={styles.privacy}><Check size={15}/> Κάθε σύνδεσμος ανοίγει μόνο τη συγκεκριμένη συνομιλία.</div></aside>
      <section className={styles.thread}>{selected ? <><header className={styles.threadHead}><span className={styles.avatar}><Hotel size={19}/></span><div><b>{selected.organization_name}</b><span>{selected.contact_name} · {selected.is_active ? "Ιδιωτική συνομιλία" : "Ανενεργή"}</span></div><button className={styles.accessButton} disabled={busy} onClick={() => void updatePartnerAccess(true)} title="Δημιουργία ή ανανέωση ιδιωτικού συνδέσμου"><Link2 size={15}/><span>Link</span></button><button className={`${styles.accessButton} ${selected.is_active ? styles.revokeButton : ""}`} disabled={busy} onClick={() => void updatePartnerAccess(false)} title={selected.is_active ? "Απενεργοποίηση συνδέσμου" : "Ενεργοποίηση συνομιλίας"}>{selected.is_active ? <X size={15}/> : <Check size={15}/>}<span>{selected.is_active ? "Διακοπή" : "Ενεργοποίηση"}</span></button></header><div className={styles.messageList}>{messages.map((message,index) => <article key={message.id ?? `${message.created_at}-${index}`} className={`${styles.message} ${message.sender === "owner" ? styles.outgoing : message.sender === "assistant" ? styles.system : styles.incoming}`}><small>{message.sender === "assistant" ? "Αυτόματο μήνυμα" : message.sender_label} · {formatTime(message.created_at)}</small><p>{message.body}</p></article>)}<div ref={endOfMessages}/></div><div className={styles.quickReplies}><span>Γρήγορα μηνύματα</span>{quickReplies.map(reply => <button key={reply} type="button" onClick={() => setDraft(reply)}>{reply}</button>)}</div><form className={styles.composer} onSubmit={sendMessage}><textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={4000} placeholder="Γράψτε ένα μήνυμα…" disabled={!selected.is_active}/><div><span>{draft.length}/4000 · Συνήθως απαντούν μέσα από το link τους</span><button disabled={busy || !draft.trim() || !selected.is_active}><Send size={16}/>Αποστολή</button></div></form></> : <div className={styles.noThread}><span><MessageCircle size={27}/></span><b>Η επικοινωνία γίνεται απλή</b><p>Διαλέξτε συνεργάτη ή δημιουργήστε νέα επαφή. Οι απαντήσεις θα εμφανιστούν εδώ σε πραγματικό χρόνο.</p><button onClick={() => setShowNew(true)}><Plus size={16}/>Προσθήκη συνεργάτη</button></div>}</section>
    </section>
  </main>;
}
