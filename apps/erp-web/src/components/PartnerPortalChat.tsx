"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, CircleHelp, MessageCircle, Send, ShieldCheck } from "lucide-react";
import styles from "./PartnerPortalChat.module.css";

type Message = { sender: string; sender_label: string; body: string; created_at: string };
type PortalData = { partner?: { organizationName: string; contactName: string }; messages?: Message[]; error?: string };
const suggestions = ["Θέλω να ζητήσω μεταφορά", "Χρειάζεται αλλαγή ώρας", "Πού βρίσκεται το όχημα;"];
const portalApi = (token: string) => {
  const base = window.location.pathname.replace(/\/partners\/[^/]+\/?$/, "").replace(/\/+$/, "");
  return `${base}/api/partner-portal/${encodeURIComponent(token)}`;
};

export function PartnerPortalChat({ token }: { token: string }) {
  const [data, setData] = useState<PortalData>({});
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const endOfMessages = useRef<HTMLDivElement>(null);
  const refresh = useCallback(async () => {
    try { const response = await apiFetch(portalApi(token), { cache: "no-store" }); const body = await response.json() as PortalData; if (!response.ok) throw new Error(body.error ?? "Ο σύνδεσμος συνομιλίας δεν είναι ενεργός."); setData(body); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Η συνομιλία δεν είναι διαθέσιμη."); }
  }, [token]);
  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 5_000); return () => window.clearInterval(timer); }, [refresh]);
  useEffect(() => { endOfMessages.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [data.messages]);
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!draft.trim()) return; setBusy(true); setError("");
    try { const response = await apiFetch(portalApi(token), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: draft.trim() }) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "Το μήνυμα δεν στάλθηκε."); setDraft(""); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Το μήνυμα δεν στάλθηκε."); }
    finally { setBusy(false); }
  };
  return <main className={styles.page}><div className={styles.glow}/><header className={styles.brand}><span className={styles.brandMark}>CD</span><span><b>Corfu Digital</b><small>ΣΥΝΕΡΓΑΤΕΣ</small></span><span className={styles.secure}><ShieldCheck size={14}/>Ιδιωτική συνομιλία</span></header><section className={styles.card}><header className={styles.cardHead}><span className={styles.icon}><MessageCircle size={21}/></span><div><small>ΑΜΕΣΗ ΕΠΙΚΟΙΝΩΝΙΑ</small><h1>{data.partner?.organizationName ?? "Καλώς ήρθατε"}</h1><p>Συνομιλία με την ομάδα Corfu Digital</p></div><span className={styles.online}><i/>ONLINE</span></header><div className={styles.messages}>{data.messages?.map((message,index) => <article key={`${message.created_at}-${index}`} className={`${styles.message} ${message.sender === "partner" ? styles.mine : message.sender === "assistant" ? styles.system : styles.theirs}`}><small>{message.sender === "partner" ? "Εσείς" : message.sender === "assistant" ? "Αυτόματο μήνυμα" : "Corfu Digital"} · {new Intl.DateTimeFormat("el-GR", { hour: "2-digit", minute: "2-digit" }).format(new Date(message.created_at))}</small><p>{message.body}</p></article>)}{!data.messages?.length && <div className={styles.welcome}><span><MessageCircle size={21}/></span><b>Πώς μπορούμε να βοηθήσουμε;</b><p>Στείλτε μια ερώτηση ή επιλέξτε ένα θέμα για να ξεκινήσει η συνομιλία.</p></div>}<div ref={endOfMessages}/></div>{!draft && <div className={styles.suggestions}>{suggestions.map(item => <button type="button" key={item} onClick={() => setDraft(item)}>{item}<ArrowUpRight size={13}/></button>)}</div>}{error && <div className={styles.error}><CircleHelp size={16}/>{error}</div>}<form className={styles.composer} onSubmit={send}><textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder="Γράψτε το μήνυμά σας…" maxLength={4000} disabled={Boolean(error)}/><div><span>Η ομάδα μας θα σας απαντήσει σε αυτό το chat.</span><button disabled={busy || !draft.trim() || Boolean(error)}><Send size={16}/>Αποστολή</button></div></form><footer className={styles.footer}><Check size={14}/> Οι απαντήσεις ενημερώνονται αυτόματα</footer></section><p className={styles.footnote}>Χρησιμοποιήστε αυτόν τον σύνδεσμο μόνο για τη δική σας συνεργασία.</p></main>;
}
