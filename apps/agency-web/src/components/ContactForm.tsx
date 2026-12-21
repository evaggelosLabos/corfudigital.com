"use client";

import { recordEnquiry } from "./agencyAnalytics";
import { useEffect, useState, type FormEvent } from "react";

type Challenge = { a: number; b: number; token: string };

const copy = {
  el: {
    title: "Στείλτε μας μήνυμα", name: "Όνομα", email: "Email", message: "Μήνυμα",
    check: "Έλεγχος ασφαλείας", send: "Αποστολή μηνύματος", sending: "Αποστολή…",
    retry: "Νέος έλεγχος", ok: "Λάβαμε το μήνυμά σας.", invalid: "Ελέγξτε τα στοιχεία της φόρμας.",
    challenge: "Δοκιμάστε ξανά με τον νέο έλεγχο ασφαλείας.",
    rate: "Έγιναν πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγα λεπτά.",
    unavailable: "Η φόρμα δεν είναι διαθέσιμη αυτή τη στιγμή. Μπορείτε να μας στείλετε email.",
  },
  en: {
    title: "Send us a message", name: "Name", email: "Email", message: "Message",
    check: "Spam check", send: "Send message", sending: "Sending…",
    retry: "Get a new check", ok: "We received your message.", invalid: "Please check your form details.",
    challenge: "Please try again with the new spam check.",
    rate: "Too many attempts. Please try again in a few minutes.",
    unavailable: "The form is unavailable right now. You can reach us by email.",
  },
};

export function ContactForm({ isEl }: { isEl: boolean }) {
  const t = copy[isEl ? "el" : "en"];
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<"ok" | "invalid" | "challenge" | "rate" | "unavailable" | null>(null);

  async function refreshChallenge() {
    setLoading(true);
    setChallenge(null);
    try {
      const response = await fetch("/api/contact", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setChallenge(await response.json());
    } catch {
      setStatus("unavailable");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshChallenge();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge || sending) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setSending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, token: challenge.token }),
      });
      if (response.ok) {
        if (response.status === 201) recordEnquiry();
        form.reset();
        setStatus("ok");
        await refreshChallenge();
      } else {
        const { error } = await response.json();
        if (error === "challenge") {
          setStatus("challenge");
          await refreshChallenge();
        } else {
          setStatus(error === "rate" || error === "invalid" ? error : "unavailable");
        }
      }
    } catch {
      setStatus("unavailable");
    } finally {
      setSending(false);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-slate-500 bg-slate-900 px-3 py-2 text-white";

  return (
    <form onSubmit={submit} aria-labelledby="contact-form-title" className="grid w-full min-w-0 gap-3 text-sm text-slate-100">
      <h3 id="contact-form-title" className="text-xl font-bold">{t.title}</h3>
      <label>{t.name}<input className={field} name="name" autoComplete="name" required maxLength={120} /></label>
      <label>{t.email}<input className={field} type="email" name="email" autoComplete="email" required maxLength={254} /></label>
      <label>{t.message}<textarea className={field} name="message" rows={4} required minLength={10} maxLength={3000} /></label>
      <div hidden aria-hidden="true">
        <label>Website<input name="website" autoComplete="off" tabIndex={-1} /></label>
      </div>
      {challenge && (
        <label key={challenge.token}>{t.check} · {challenge.a} + {challenge.b} = ?
          <input className={field + " max-w-24 block"} name="answer" inputMode="numeric" autoComplete="off" required maxLength={2} />
        </label>
      )}
      {status && <p role="status">{t[status]}</p>}
      {!challenge && !loading && (
        <button type="button" className="justify-self-start underline" onClick={() => { setStatus(null); void refreshChallenge(); }}>
          {t.retry}
        </button>
      )}
      <button type="submit" className="cd-button cd-button-blue justify-self-start disabled:opacity-60" disabled={!challenge || sending}>
        {sending ? t.sending : t.send}
      </button>
    </form>
  );
}
