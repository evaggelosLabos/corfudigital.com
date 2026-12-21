const id = "G-2M4NRJL2QB";
export const analyticsAvailable = /^G-[A-Z0-9]{6,20}$/.test(id);
const choiceName = "cd_analytics_v1";
const lifetime = 15552000;
type Choice = "yes" | "no";
type EventName = "page_view" | "generate_lead" | "phone_click" | "email_click" | "gbp_visit";
type Client = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
let active = false;
let lastPage = "";
let lastCampaign = false;

export function readChoice(): Choice | undefined {
  try {
    const value = document.cookie.split(/;\s*/).find(c => c.startsWith(choiceName + "="))?.split("=")[1];
    if (value === "yes" || value === "no") return value;
  } catch { /* Cookies unavailable. Keep analytics off. */ }
}

function persist(name: string, value: string, age: number, domain = "") {
  document.cookie = name + "=" + value + "; Path=/; Max-Age=" + age + "; SameSite=Lax" +
    (domain ? "; Domain=" + domain : "") + (location.protocol === "https:" ? "; Secure" : "");
}

export function chooseAnalytics(choice: Choice) {
  try { persist(choiceName, choice, lifetime); } catch { /* Fail closed. */ }
  syncAnalytics(choice);
}

function stop() {
  const w = window as Client;
  active = false;
  lastPage = "";
  lastCampaign = false;
  Reflect.set(w, "ga-disable-" + id, true);
  try {
    w.gtag?.("consent", "update", { analytics_storage: "denied" });
    for (const name of ["_ga", "_ga_" + id.slice(2)]) {
      persist(name, "", 0);
      persist(name, "", 0, location.hostname);
    }
  } catch { /* Disabling the tag does not depend on cookie access. */ }
}

export function syncAnalytics(choice = readChoice()) {
  if (!analyticsAvailable) return;
  if (choice !== "yes" || readChoice() !== "yes") {
    if (active || choice === "no") stop();
    return;
  }
  if (!active) {
    const w = window as Client;
    Reflect.set(w, "ga-disable-" + id, false);
    w.dataLayer ??= [];
    if (!w.gtag) {
      // Google tag expects an Arguments object in the data layer.
      w.gtag = function () { w.dataLayer!.push(arguments); };
      w.gtag("consent", "default", {
        analytics_storage: "denied", ad_storage: "denied",
        ad_user_data: "denied", ad_personalization: "denied"
      });
      w.gtag("js", new Date());
    }
    w.gtag("consent", "update", { analytics_storage: "granted" });
    w.gtag("config", id, {
      send_page_view: false, cookie_domain: "none", cookie_expires: lifetime,
      cookie_update: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname, page_referrer: ""
    });
    if (!document.getElementById("cd-ga4")) {
      const tag = document.createElement("script");
      tag.id = "cd-ga4";
      tag.async = true;
      tag.referrerPolicy = "origin";
      tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      tag.onerror = () => { tag.remove(); active = false; lastPage = ""; lastCampaign = false; };
      document.head.appendChild(tag);
    }
    active = true;
  }
  const query = new URLSearchParams(location.search);
  const gbp = query.get("utm_source") === "google" && query.get("utm_medium") === "organic" && query.get("utm_campaign") === "gbp";
  const page = location.origin + location.pathname;
  if (lastPage === page && lastCampaign === gbp) return;
  const previous = lastPage;
  lastPage = page;
  lastCampaign = gbp;
  let referrer = previous;
  if (!referrer && document.referrer) {
    try { referrer = new URL(document.referrer).origin + "/"; } catch { /* Ignore malformed referrers. */ }
  }
  const attribution: Record<string, string> = gbp ? { campaign_source: "google", campaign_medium: "organic", campaign_name: "gbp" } : {};
  emit("page_view", { page_referrer: referrer, ...attribution });
  if (gbp) emit("gbp_visit", attribution);
}

function emit(name: EventName, fields: Record<string, string> = {}) {
  if (!active || readChoice() !== "yes") return;
  (window as Client).gtag?.("event", name, {
    send_to: id, page_location: location.origin + location.pathname,
    language: location.pathname.split("/")[1] === "el" ? "el" : "en", ...fields
  });
}

export function recordEnquiry() {
  try { emit("generate_lead", { method: "contact_form" }); } catch { /* Never interrupt a successful enquiry. */ }
}

export function recordContactClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const protocol = event.target.closest("a")?.protocol;
  if (protocol === "tel:") emit("phone_click");
  if (protocol === "mailto:") emit("email_click");
}
