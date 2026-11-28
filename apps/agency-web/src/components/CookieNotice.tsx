"use client";

import { useEffect, useState } from "react";

const noticeCookie = "cd_cookie_notice";

export function CookieNotice({ isEl }: { isEl: boolean }) {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    setOpen(!document.cookie.split("; ").some((cookie) => cookie === noticeCookie + "=seen"));
  }, []);

  function acknowledge() {
    document.cookie = noticeCookie + "=seen; Max-Age=15552000; Path=/; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
    setOpen(false);
  }

  return (
    <>
      <div className="bg-slate-950 px-4 py-2 text-center text-sm text-slate-300">
        <button type="button" className="underline underline-offset-4" onClick={() => setOpen(true)}>
          {isEl ? "Πληροφορίες για τα cookies" : "Cookie information"}
        </button>
      </div>
      {open && (
        <aside aria-labelledby="cookie-notice-title" className="fixed inset-x-4 bottom-4 z-[100] max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-slate-950 shadow-xl sm:left-6">
          <h2 id="cookie-notice-title" className="font-bold">Cookies</h2>
          <p className="mt-2 text-sm leading-relaxed">
            {isEl
              ? "Η ιστοσελίδα αποθηκεύει την επιλογή σας για αυτή την ειδοποίηση για έως έξι μήνες. Η υπηρεσία προστασίας του ιστοτόπου μπορεί να χρησιμοποιεί απαραίτητα cookies ασφαλείας. Η ιστοσελίδα δεν χρησιμοποιεί cookies διαφήμισης ή ανάλυσης επισκεψιμότητας."
              : "This site remembers your choice about this notice for up to six months. Our site protection service may use essential security cookies. The site does not use advertising or analytics cookies."}
          </p>
          <button type="button" className="mt-4 rounded-full bg-blue-700 px-4 py-2 text-sm font-semibold text-white" onClick={acknowledge}>
            {isEl ? "Εντάξει" : "Got it"}
          </button>
        </aside>
      )}
    </>
  );
}
