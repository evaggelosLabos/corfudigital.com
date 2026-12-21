"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { analyticsAvailable, chooseAnalytics, readChoice, recordContactClick, syncAnalytics } from "./agencyAnalytics";

function AnalyticsNavigation() {
  const path = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    syncAnalytics();
  }, [path, search]);
  useEffect(() => {
    const refresh = () => syncAnalytics();
    document.addEventListener("click", recordContactClick, true);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("click", recordContactClick, true);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return null;
}

const noticeCookie = "cd_cookie_notice";

export function CookieNotice({ isEl }: { isEl: boolean }) {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    setOpen(analyticsAvailable ? !readChoice() : !document.cookie.split("; ").some((cookie) => cookie === noticeCookie + "=seen"));
  }, []);

  function acknowledge() {
    document.cookie = noticeCookie + "=seen; Max-Age=15552000; Path=/; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
    setOpen(false);
  }

  return (
    <>
      {analyticsAvailable && <Suspense fallback={null}><AnalyticsNavigation /></Suspense>}
      <div className="bg-slate-950 px-4 py-2 text-center text-sm text-slate-300">
        <button type="button" className="underline underline-offset-4" onClick={() => setOpen(true)}>
          {isEl ? "Ρυθμίσεις cookies" : "Cookie settings"}
        </button>
      </div>
      {open && (
        <aside aria-labelledby="cookie-notice-title" className="fixed inset-x-4 bottom-4 z-[100] max-h-[80dvh] overflow-y-auto max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-slate-950 shadow-xl sm:left-6">
          <h2 id="cookie-notice-title" className="font-bold">Cookies</h2>
          {analyticsAvailable ? (
            <>
              <p className="mt-2 text-sm leading-relaxed">
                {isEl
                  ? "Με τη συγκατάθεσή σας, το Corfu Digital χρησιμοποιεί το Google Analytics 4 για να μετρά επισκέψεις, πηγές επισκεψιμότητας, επιτυχημένες υποβολές φόρμας και κλικ σε τηλέφωνο ή email. Η Google λαμβάνει δεδομένα χρήσης και αναγνωριστικά cookies. Δεν στέλνουμε το περιεχόμενο της φόρμας. Δεν χρησιμοποιούμε cookies διαφήμισης."
                  : "With your consent, Corfu Digital uses Google Analytics 4 to measure page visits, referrals, successful enquiries and phone or email clicks. Google receives usage data and cookie identifiers. We exclude form contents and do not use advertising cookies."}
              </p>
              <p className="mt-2 text-sm">
                {isEl
                  ? "Η επιλογή σας και τα προαιρετικά cookies ανάλυσης διατηρούνται έως 180 ημέρες. Μπορείτε να ανακαλέσετε τη συγκατάθεσή σας από τις Ρυθμίσεις cookies στο κάτω μέρος της σελίδας. Τα απαραίτητα cookies ασφαλείας παραμένουν ενεργά."
                  : "Your choice and optional analytics cookies last up to 180 days. Withdraw at any time using Cookie settings in the footer. Essential security cookies remain available."}{" "}
                <a className="underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">{isEl ? "Πώς χρησιμοποιεί η Google τα δεδομένα" : "How Google uses data"}</a>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(["no", "yes"] as const).map(choice => (
                  <button key={choice} type="button" className="rounded-full bg-blue-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => { chooseAnalytics(choice); setOpen(false); }}>
                    {choice === "yes" ? (isEl ? "Αποδοχή ανάλυσης" : "Allow analytics") : (isEl ? "Μόνο απαραίτητα" : "Essential only")}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm leading-relaxed">
                {isEl
                  ? "Η ιστοσελίδα αποθηκεύει την επιλογή σας για αυτή την ειδοποίηση για έως έξι μήνες. Η υπηρεσία προστασίας του ιστοτόπου μπορεί να χρησιμοποιεί απαραίτητα cookies ασφαλείας. Η ιστοσελίδα δεν χρησιμοποιεί cookies διαφήμισης ή ανάλυσης επισκεψιμότητας."
                  : "This site remembers your choice about this notice for up to six months. Our site protection service may use essential security cookies. The site does not use advertising or analytics cookies."}
              </p>
              <button type="button" className="mt-4 rounded-full bg-blue-700 px-4 py-2 text-sm font-semibold text-white" onClick={acknowledge}>
                {isEl ? "Εντάξει" : "Got it"}
              </button>
            </>
          )}
        </aside>
      )}
    </>
  );
}
