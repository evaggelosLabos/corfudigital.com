"use client";

import Link from "next/link";
import { ArrowRight, Building2, CheckCircle2, Compass, Search, Smartphone } from "lucide-react";
import { Badge, Button } from "@repo/ui";
import { useLanguage } from "../context/LanguageContext";
import { Navbar } from "../components/Navbar";
import { WebsiteFaq } from "../components/WebsiteFaq";

const projects = [
  { name: "Marcopolo Hotel", url: "https://marcopolocorfu.com", type: { el: "Ξενοδοχείο · Γουβιά", en: "Hotel · Gouvia" }, description: { el: "Ιστοσελίδα για το Marcopolo Hotel στα Γουβιά, με παρουσίαση δωματίων και απευθείας κρατήσεις.", en: "Guests can explore the rooms at Marcopolo Hotel in Gouvia and book directly from the hotel website." } },
  { name: "SeaMemories360", url: "https://www.seamemories360.com", type: { el: "Θαλάσσιες εμπειρίες · Κέρκυρα", en: "Sea experiences · Corfu" }, description: { el: "Ιστοσελίδα για θαλάσσιες εμπειρίες στην Κέρκυρα, με υποβρύχια βίντεο, snorkeling και ενοικίαση sea scooter.", en: "A Corfu sea-experience website featuring underwater video, snorkeling memories, and sea scooter rental." } },
  { name: "ion-boats", url: "https://ion-boats.com", type: { el: "Σκάφη · Μπενίτσες & Παξοί", en: "Boat trips · Benitses & Paxos" }, description: { el: "Εκδρομές με σκάφος, επιλογή πακέτων και online κρατήσεις για θαλάσσιες εμπειρίες στην Κέρκυρα και τους Παξούς.", en: "Boat trips, package selection, and online bookings for sea experiences around Corfu and Paxos." } },
  { name: "Corfu Transfers", url: "https://corfutransfersapp.com", type: { el: "Μεταφορές · Αεροδρόμιο & λιμάνι", en: "Transfers · Airport & port" }, description: { el: "Σύστημα κρατήσεων με τιμολόγηση διαδρομών, προγραμματισμό παραλαβών και ειδοποιήσεις οδηγών.", en: "A transfer booking system with route pricing, pickup scheduling, and driver notifications." } },
];

export function WebsiteDevelopmentView() {
  const { lang } = useLanguage();
  const isEl = lang === "el";
  const features = [
    { icon: Building2, title: isEl ? "Ιστοσελίδες για επιχειρήσεις της Κέρκυρας" : "Websites for Corfu businesses", text: isEl ? "Οργανώνουμε υπηρεσίες, πληροφορίες και στοιχεία επικοινωνίας σε σελίδες που βοηθούν τον πελάτη να καταλάβει τι προσφέρετε και πώς θα επικοινωνήσει μαζί σας." : "We organise your services, useful information, and contact details into pages that help customers understand what you offer and how to reach you." },
    { icon: Smartphone, title: isEl ? "Πληροφορίες εύκολες στο κινητό" : "Clear on a visitor’s phone", text: isEl ? "Σχεδιάζουμε πρώτα τις βασικές διαδρομές του επισκέπτη: να βρει δωμάτια, υπηρεσίες, σημείο παραλαβής ή τρόπο επικοινωνίας χωρίς περιττά βήματα." : "We plan around the tasks visitors need to complete on mobile: finding rooms, services, pickup details, or a way to contact you." },
    { icon: Search, title: isEl ? "Δομή που εξηγεί την επιχείρησή σας" : "A structure that explains your business", text: isEl ? "Καθαροί τίτλοι, ξεχωριστές σελίδες υπηρεσιών, χρήσιμες εσωτερικές συνδέσεις και σωστά μεταδεδομένα βοηθούν ανθρώπους και μηχανές αναζήτησης να κατανοούν το περιεχόμενο." : "Clear headings, focused service pages, useful internal links, and accurate metadata help visitors and search engines understand the site." },
    { icon: Compass, title: isEl ? "Λειτουργίες για τουρισμό και κρατήσεις" : "Tourism and booking features", text: isEl ? "Ανάλογα με το έργο, σχεδιάζουμε παρουσίαση καταλυμάτων ή εκδρομών, αιτήματα ενδιαφέροντος, επιλογή πακέτων και σύνδεση με συστήματα κρατήσεων." : "Depending on the project, we build property or trip pages, enquiry flows, package selection, and connections to booking systems." },
  ];
  const steps = isEl
    ? ["Ορίζουμε το κοινό, τις υπηρεσίες, τις γλώσσες και την ενέργεια που θέλετε να κάνει ο επισκέπτης.", "Σχεδιάζουμε τη δομή και το περιεχόμενο πριν οριστικοποιήσουμε την εμφάνιση.", "Κατασκευάζουμε την ιστοσελίδα και ελέγχουμε φόρμες, βασικές λειτουργίες και προβολή σε κινητά και υπολογιστές.", "Δημοσιεύουμε, οργανώνουμε τη φιλοξενία και συμφωνούμε πώς θα γίνονται οι ενημερώσεις και η τεχνική υποστήριξη."]
    : ["We define your audience, services, languages, and the action visitors should take.", "We plan the page structure and content before settling the visual direction.", "We build the site and review forms, key features, and layouts on phones and desktops.", "We launch, arrange hosting, and agree how updates and technical support will work."];

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <Navbar />
      <section className="bg-white border-b border-slate-200 py-20 sm:py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
          <Badge color="blue">{isEl ? "Corfu Digital · Κέρκυρα" : "Corfu Digital · Corfu, Greece"}</Badge>
          <h1 className="mt-5 text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight">
            {isEl ? "Κατασκευή ιστοσελίδων στην Κέρκυρα για επιχειρήσεις και τουρισμό" : "Web development in Corfu"}
          </h1>
          <p className="mt-6 max-w-3xl mx-auto text-lg sm:text-xl leading-relaxed text-slate-600">
            {isEl ? "Κατασκευάζουμε ιστοσελίδες για επιχειρήσεις στην Κέρκυρα, από εταιρικές παρουσιάσεις και φόρμες ενδιαφέροντος μέχρι online κρατήσεις για καταλύματα, εκδρομές και μεταφορές." : "From our base in Gastouri, we design and build websites in Greek and English. We help local businesses take enquiries, sell boat trips and accept direct bookings for hotels and villas."}
          </p>
          <div className="mt-9 flex flex-col sm:flex-row justify-center gap-3">
            <Link href={`/${lang}#contact`}><Button size="lg" variant="primary">{isEl ? "Συζητήστε το έργο σας" : "Discuss your project"}<ArrowRight className="w-4 h-4 ml-2" /></Button></Link>
            <Link href={`/${lang}/case-studies`}><Button size="lg" variant="secondary">{isEl ? "Δείτε επιλεγμένα έργα" : "Explore selected projects"}</Button></Link>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-bold uppercase tracking-wider text-blue-700">{isEl ? "Τι μπορούμε να αναλάβουμε" : "What we can build"}</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold">{isEl ? "Τι χρειάζεται να βρίσκει και να κάνει ο πελάτης σας;" : "What should a customer find and do on your website?"}</h2>
          <p className="mt-4 text-slate-600 leading-relaxed">{isEl ? "Ξεκινάμε από την πραγματική διαδρομή του πελάτη: αναζήτηση υπηρεσίας, αξιολόγηση επιλογών και επικοινωνία ή κράτηση. Η δομή της ιστοσελίδας ακολουθεί αυτή τη διαδρομή." : "We start with the customer’s real journey: finding a service, comparing options, and getting in touch or making a booking. The site structure follows that journey."}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          {features.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm">
            <Icon className="w-8 h-8 text-blue-600 mb-4" />
            <h3 className="text-xl font-bold">{title}</h3>
            <p className="mt-2 text-slate-600 leading-relaxed">{text}</p>
          </article>)}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="text-3xl font-bold">{isEl ? "Ιστοσελίδες για τις πραγματικές ανάγκες μιας επιχείρησης στην Κέρκυρα" : "Do you need an enquiry form or a booking system?"}</h2>
        <div className="mt-6 space-y-5 text-slate-700 leading-relaxed">
          <p>{isEl ? "Μια τοπική επιχείρηση χρειάζεται συνήθως ξεκάθαρες σελίδες υπηρεσιών, ώρες ή περιοχές εξυπηρέτησης, χρήσιμες φωτογραφίες και άμεσο τρόπο επικοινωνίας. Για ξενοδοχεία και βίλες, οργανώνουμε τις πληροφορίες διαμονής και εξετάζουμε πώς θα λειτουργούν τα αιτήματα ή οι απευθείας κρατήσεις. Για εκδρομές και μεταφορές, μπορεί να χρειάζονται επιλογή πακέτου, στοιχεία παραλαβής ή σύνδεση με πλατφόρμα κρατήσεων." : "If you quote each job individually, a short form can collect the date, location and details you need to reply. For an airport transfer, that might mean the flight number, destination and passenger count."}</p>
          <p>{isEl ? "Δεν χρειάζεται κάθε επιχείρηση τις ίδιες λειτουργίες. Συμφωνούμε ποιες γλώσσες χρειάζονται, ποιο περιεχόμενο πρέπει να ετοιμαστεί, αν θα αλλάζετε μόνοι σας τιμές ή φωτογραφίες και ποια εξωτερικά συστήματα πρέπει να συνδεθούν. Έτσι η αρχική έκδοση καλύπτει συγκεκριμένες ανάγκες και μπορεί να εξελιχθεί αργότερα." : "If you already know the price and availability, customers can book on the spot. For a villa, we first check how your calendar handles a reservation from another platform. For a boat trip, we check how many seats remain on each departure."}</p>
          <p>{isEl ? "Το κόστος και ο χρόνος κατασκευής εξαρτώνται από τον αριθμό σελίδων και γλωσσών, το διαθέσιμο υλικό και τις λειτουργίες ή διασυνδέσεις. Πριν δώσουμε πρόταση, ξεκαθαρίζουμε τι περιλαμβάνεται, τη φιλοξενία και την υποστήριξη μετά τη δημοσίευση." : "Cost and timing depend on the number of pages and languages, the content available, and any features or integrations. Before quoting, we clarify the scope, hosting, and support after launch."}</p>
        </div>
        <ul className="mt-6 space-y-3 text-slate-700">
          <li><Link className="font-semibold text-blue-700 hover:underline" href={`/${lang}/services/hotel-websites`}>{isEl ? "Ιστοσελίδες ξενοδοχείων" : "Hotel websites"}</Link> — {isEl ? "Παρουσιάστε τους τύπους δωματίων και συνδέστε τους με τη μηχανή κρατήσεων." : "Let guests compare rooms and continue to your booking engine."}</li>
          <li><Link className="font-semibold text-blue-700 hover:underline" href={`/${lang}/services/villa-booking-engines`}>{isEl ? "Κρατήσεις για βίλες" : "Villa booking systems"}</Link> — {isEl ? "Συντονίστε τη διαθεσιμότητα της βίλας με τα ημερολόγια των πλατφορμών σας." : "Keep direct bookings in sync with your other calendars."}</li>
          <li><Link className="font-semibold text-blue-700 hover:underline" href={`/${lang}/services/boat-tours-transfers`}>{isEl ? "Εκδρομές και μεταφορές" : "Boat trips and transfers"}</Link> — {isEl ? "Δώστε επιλογές διαδρομής, ώρας και σημείου παραλαβής." : "Give visitors a choice of routes, times and pickup points."}</li>
        </ul>
        <p className="mt-6 text-slate-700">{isEl ? "Για την πρώτη συζήτηση αρκούν μια σύντομη περιγραφή της επιχείρησης, οι βασικές υπηρεσίες σας και ένας στόχος — για παράδειγμα περισσότερα αιτήματα, απευθείας κρατήσεις ή καλύτερη παρουσίαση των εκδρομών σας. Αν έχετε ήδη ιστοσελίδα, κείμενα, φωτογραφίες ή λογότυπο, μπορούμε να ξεκινήσουμε από αυτά." : "For the first conversation, bring a short description of your business, your main services, and one goal—such as more enquiries, direct bookings, or a clearer presentation of your trips. If you already have a website, copy, photos, or a logo, we can start with those."}</p>
        <Link className="inline-block mt-6 font-semibold text-blue-700 hover:underline" href={`/${lang}/guides/website-cost-corfu`}>{isEl ? "Διαβάστε τον οδηγό για το κόστος ιστοσελίδας στην Κέρκυρα →" : "Read our guide to website costs in Corfu →"}</Link>
        <Link className="block mt-3 font-semibold text-blue-700 hover:underline" href={`/${lang}/blog`}>{isEl ? "Όλοι οι οδηγοί για ιστοσελίδες και κρατήσεις στην Κέρκυρα →" : "Browse all website and booking guides →"}</Link>
      </section>

      <section className="bg-slate-900 text-white py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5 mb-8">
            <div><p className="text-sm font-bold uppercase tracking-wider text-blue-300">{isEl ? "Επιλεγμένα έργα" : "Selected work"}</p><h2 className="mt-2 text-3xl sm:text-4xl font-bold">{isEl ? "Πραγματικά έργα για ξενοδοχεία, δραστηριότητες και μεταφορές" : "Real websites and booking systems for Corfu businesses"}</h2></div>
            <Link href={`/${lang}/case-studies`} className="inline-flex items-center gap-2 text-blue-300 hover:text-white font-semibold">{isEl ? "Όλα τα έργα" : "All case studies"}<ArrowRight className="w-4 h-4" /></Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {projects.map((project) => <a key={project.name} href={project.url} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-700 bg-slate-800 p-5 hover:border-blue-400 transition">
              <span className="text-sm text-blue-300">{project.type[lang]}</span><h3 className="mt-2 text-lg font-bold">{project.name}</h3><p className="mt-3 text-sm leading-relaxed text-slate-300">{project.description[lang]}</p><span className="mt-4 inline-flex items-center gap-2 text-sm text-slate-300">{isEl ? "Επίσκεψη ιστοσελίδας" : "Visit website"}<ArrowRight className="w-4 h-4" /></span>
            </a>)}
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="max-w-2xl mb-8"><p className="text-sm font-bold uppercase tracking-wider text-blue-700">{isEl ? "Η διαδικασία" : "How we work"}</p><h2 className="mt-2 text-3xl sm:text-4xl font-bold">{isEl ? "Από την ιδέα στη δημοσίευση" : "From first discussion to launch"}</h2></div>
        <ol className="space-y-4">{steps.map((step, index) => <li key={step} className="flex gap-4 rounded-xl bg-white border border-slate-200 p-5"><span className="flex w-9 h-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold">{index + 1}</span><span className="pt-1 text-slate-700 leading-relaxed">{step}</span><CheckCircle2 className="w-5 h-5 text-emerald-600 ml-auto mt-1 shrink-0" /></li>)}</ol>
        <div className="mt-10 rounded-2xl bg-blue-50 border border-blue-100 p-7 sm:p-9 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div><h2 className="text-2xl font-bold">{isEl ? "Έχετε μια ιδέα για την επιχείρησή σας;" : "Have a website idea for your business?"}</h2><p className="mt-2 text-slate-600">{isEl ? "Πείτε μας τι χρειάζεστε και θα συζητήσουμε τα επόμενα βήματα." : "Tell us what you need and we’ll talk through the next steps."}</p></div>
          <Link href={`/${lang}#contact`} className="shrink-0"><Button size="lg" variant="primary">{isEl ? "Επικοινωνία" : "Get in touch"}<ArrowRight className="w-4 h-4 ml-2" /></Button></Link>
        </div>
      </section>
      <WebsiteFaq />
    </main>
  );
}
