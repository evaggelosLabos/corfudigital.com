"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api-fetch";
import styles from "./ErpAuthGate.module.css";

export function ErpAuthGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") { setAuthenticated(true); setReady(true); return; }
    void apiFetch("/api/session", { cache: "no-store" }).then(response => setAuthenticated(response.ok)).catch(() => setAuthenticated(false)).finally(() => setReady(true));
  }, []);
  if (!ready) return <main className={styles.loading}><div className={styles.mark}>CD</div><span>Φόρτωση ασφαλούς χώρου…</span></main>;
  if (authenticated) return children;
  return <Login onLogin={() => setAuthenticated(true)} />;
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await apiFetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Δεν ήταν δυνατή η σύνδεση.");
      onLogin();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Δεν ήταν δυνατή η σύνδεση."); }
    finally { setBusy(false); }
  };
  return <main className={styles.page}><div className={styles.glow}/><header className={styles.brand}><span className={styles.mark}>CD</span><span><b>Corfu Digital</b><small>BUSINESS ERP</small></span><span className={styles.secure}><ShieldCheck size={14}/>Ασφαλής σύνδεση</span></header><form className={styles.card} onSubmit={submit}><span className={styles.icon}><LockKeyhole size={21}/></span><div className={styles.kicker}>ΚΑΛΩΣ ΗΡΘΑΤΕ</div><h1>Σύνδεση στο ERP<span>.</span></h1><p>Χρησιμοποιήστε τον λογαριασμό ιδιοκτήτη της επιχείρησης.</p><label>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="owner@corfudigital.com"/></label><label>Κωδικός πρόσβασης<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Ο κωδικός σας"/></label>{error && <div role="alert" className={styles.error}>{error}</div>}<button disabled={busy}>{busy ? "Έλεγχος…" : "Σύνδεση"}<ArrowRight size={16}/></button><div className={styles.foot}><ShieldCheck size={14}/> Η συνεδρία λήγει αυτόματα μετά από 8 ώρες.</div></form><a className={styles.back} href="/">← Επιστροφή στο Corfu Digital</a></main>;
}
