"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Anchor,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Factory,
  Globe,
  MapPin,
  Rocket,
  Sparkles,
  Smartphone,
  Workflow,
} from "lucide-react";
import { WebsiteFaq } from "./WebsiteFaq";
import { ContactForm } from "./ContactForm";
import { MovingPixels } from "./MovingPixels";
import "./corfu-experience.css";

type Audience = {
  name: string;
  summary: string;
  description: string;
  product: string;
  metric: string;
  metricLabel: string;
  steps: string[];
  manual: string;
  stats: [string, string, string];
  statLabels: [string, string, string];
  activityValues: [string, string, string];
};

const audiences: Record<"el" | "en", Audience[]> = {
  el: [
    {
      name: "Εμπειρία πελάτη",
      summary: "Κάθε επαφή με την επιχείρησή σας, πιο απλή.",
      description: "Συνδέστε την πρώτη αναζήτηση, την κράτηση και την επικοινωνία σε μια ενιαία εμπειρία για τους πελάτες σας.",
      product: "Εμπειρία επισκέπτη",
      metric: "Άμεση",
      metricLabel: "εξυπηρέτηση πελατών",
      steps: ["Νέα κράτηση · Villa Oliva", "Μήνυμα επισκέπτη · Ελένη", "Άφιξη σήμερα · Δωμάτιο 4"],
      manual: "Μηνύματα, κλήσεις και σημειώσεις σε διαφορετικά σημεία",
      stats: ["42", "18", "96%"],
      statLabels: ["Επισκέπτες", "Κρατήσεις", "Ικανοποίηση"],
      activityValues: ["+2 νύχτες", "Απαντήθηκε", "Έτοιμο"],
    },
    {
      name: "Επιχειρήσεις υπηρεσιών",
      summary: "Ραντεβού και αιτήματα, οργανωμένα σε μία ροή.",
      description: "Από κρατήσεις και προσφορές μέχρι υπενθυμίσεις, δώστε στην ομάδα σας ένα κοινό σημείο για κάθε εξυπηρέτηση.",
      product: "Κέντρο υπηρεσιών",
      metric: "12 λεπτά",
      metricLabel: "μέσος χρόνος απάντησης",
      steps: ["Αίτημα προσφοράς · Μεταφορά", "Ραντεβού · 10:30", "Υπενθύμιση · Στάλθηκε"],
      manual: "Κρατήσεις σε κλήσεις, χαρτιά και υπολογιστικά φύλλα",
      stats: ["24", "18", "12′"],
      statLabels: ["Αιτήματα", "Επιβεβαιώθηκαν", "Απάντηση"],
      activityValues: ["€125", "Επιβεβαιώθηκε", "Στάλθηκε"],
    },
    {
      name: "ΜμΕ & παραγωγή",
      summary: "Η καθημερινή λειτουργία, σε ένα ψηφιακό σύστημα.",
      description: "Παρακολουθήστε αποθέματα, εισερχόμενα και παραγγελίες χωρίς χειροκίνητη αναζήτηση σε αρχεία και συνομιλίες.",
      product: "Έλεγχος αποθέματος",
      metric: "627",
      metricLabel: "διαθέσιμα τεμάχια",
      steps: ["Παραλαβή · PLASTIC-2-44GLN", "Παραγγελία · IBC Tank", "Αποστολή · PNV 1918"],
      manual: "Χειρόγραφες καταχωρίσεις, Excel και ενημερώσεις με μηνύματα",
      stats: ["627", "483", "193"],
      statLabels: ["Υπόλοιπο", "Εισερχόμενα", "Εξερχόμενα"],
      activityValues: ["+20 τεμ.", "−40 τεμ.", "Έτοιμο"],
    },
    {
      name: "Ιδρυτές startups",
      summary: "Από την ιδέα σε μια πλατφόρμα έτοιμη να μεγαλώσει.",
      description: "Ξεκινήστε με τα βασικά, δοκιμάστε την ιδέα σας με πραγματικούς χρήστες και εξελίξτε το προϊόν χωρίς να ξαναχτίσετε τα πάντα.",
      product: "Πίνακας εκκίνησης",
      metric: "1.2k",
      metricLabel: "πρώτοι χρήστες",
      steps: ["Νέα εγγραφή · Μάριος", "Έκδοση προϊόντος · v1.4", "Επόμενο βήμα · Ανατροφοδότηση"],
      manual: "Μια ιδέα διάσπαρτη σε σημειώσεις, δοκιμές και πρόχειρες σελίδες",
      stats: ["1.2k", "68%", "v1.4"],
      statLabels: ["Χρήστες", "Ενεργοί", "Έκδοση"],
      activityValues: ["+38", "+12%", "Κυκλοφόρησε"],
    },
  ],
  en: [
    {
      name: "Customer experience",
      summary: "Make every interaction with your business feel simple.",
      description: "Connect discovery, booking and follow-up in one clear journey for your customers and your team.",
      product: "Guest experience",
      metric: "Direct",
      metricLabel: "customer support",
      steps: ["New booking · Villa Oliva", "Guest message · Eleni", "Arriving today · Room 4"],
      manual: "Messages, calls and notes spread across different places",
      stats: ["42", "18", "96%"],
      statLabels: ["Guests", "Bookings", "Satisfaction"],
      activityValues: ["+2 nights", "Replied", "Ready"],
    },
    {
      name: "Service industry",
      summary: "Bookings and requests, moving through one clear workflow.",
      description: "Give your team one place to manage appointments, quotes and reminders, from the first request to the completed service.",
      product: "Service workspace",
      metric: "12 min",
      metricLabel: "average response time",
      steps: ["Quote request · Transfer", "Appointment · 10:30", "Reminder · Sent"],
      manual: "Bookings managed through calls, paper and spreadsheets",
      stats: ["24", "18", "12m"],
      statLabels: ["Requests", "Confirmed", "Response"],
      activityValues: ["€125", "Confirmed", "Sent"],
    },
    {
      name: "SMEs & factories",
      summary: "Run day-to-day operations from one digital system.",
      description: "Track stock, incoming goods and orders without searching through files, paper records and chat threads.",
      product: "Inventory system",
      metric: "627",
      metricLabel: "items in stock",
      steps: ["Receiving · PLASTIC-2-44GLN", "Sales order · IBC Tank", "Delivery order · PNV 1918"],
      manual: "Handwritten records, Excel and updates sent over chat",
      stats: ["627", "483", "193"],
      statLabels: ["Balance", "Total in", "Total out"],
      activityValues: ["+20 pcs", "−40 pcs", "Done"],
    },
    {
      name: "Startup founders",
      summary: "Move from a new idea to a platform ready to grow.",
      description: "Launch the essentials, learn from real users and keep evolving your product without rebuilding from scratch.",
      product: "Startup dashboard",
      metric: "1.2k",
      metricLabel: "early users",
      steps: ["New signup · Marios", "Product release · v1.4", "Next step · User feedback"],
      manual: "An idea split across notes, experiments and placeholder pages",
      stats: ["1.2k", "68%", "v1.4"],
      statLabels: ["Users", "Active", "Release"],
      activityValues: ["+38", "+12%", "Released"],
    },
  ],
};

export function CorfuExperience({ lang, isEl }: { lang: string; isEl: boolean }) {
  const [activeAudience, setActiveAudience] = useState(0);
  const [activeService, setActiveService] = useState(1);
  const [activeProject, setActiveProject] = useState(0);
  const language = isEl ? "el" : "en";
  const active = audiences[language][activeAudience];
  const Icon = [Sparkles, Globe, Factory, Rocket][activeAudience];
  const projects = isEl
    ? ["Ιστοσελίδα", "Κρατήσεις", "Ηλεκτρονικό κατάστημα", "Αυτοματισμοί"]
    : ["Website", "Booking system", "Online store", "Automation"];
  const projectDescriptions = isEl
    ? [
        "Μια ξεχωριστή παρουσία για την επιχείρησή σας.",
        "Λιγότερα μηνύματα, πιο εύκολα αιτήματα και κρατήσεις.",
        "Τα προϊόντα και οι υπηρεσίες σας, έτοιμα για το κοινό τους.",
        "Ψηφιακά εργαλεία που απλοποιούν την καθημερινή δουλειά.",
      ]
    : [
        "A distinctive online presence for your business.",
        "Fewer back-and-forth messages and easier booking enquiries.",
        "Your products and services, ready for their audience.",
        "Digital tools that make everyday work simpler.",
      ];
  const requestSubject = encodeURIComponent(
    (isEl ? "Ενδιαφέρον για " : "Interested in ") + projects[activeProject] + " - Corfu Digital",
  );
  const requestBody = encodeURIComponent(
    isEl
      ? "Γεια σας, ενδιαφέρομαι για " + projects[activeProject] + ".\n\nΛίγα λόγια για την επιχείρησή μου: "
      : "Hello, I am interested in " + projects[activeProject] + ".\n\nA little about my business: ",
  );

  const services = [
    {
      number: "01",
      title: isEl ? "Επιχειρησιακά συστήματα & ERP" : "Business & ERP System",
      text: isEl ? "Μετατρέψτε τις καθημερινές εργασίες σε μια ενιαία ψηφιακή ροή με αξιόπιστα δεδομένα." : "Turn day-to-day operations into one clear digital workflow with reliable, connected data.",
      label: isEl ? "ΡΟΗ ΕΡΓΑΣΙΑΣ" : "CONNECTED WORKFLOWS",
      href: "/" + lang + "/services/digital-transformation",
      icon: Workflow,
      visual: "flow",
      features: isEl ? ["Συνδέστε τα εργαλεία που ήδη χρησιμοποιείτε", "Μειώστε τις χειροκίνητες καταχωρίσεις", "Παρακολουθήστε την εργασία σε πραγματικό χρόνο"] : ["Connect the tools you already use", "Reduce repetitive manual work", "Track operations in real time"],
    },
    {
      number: "02",
      title: isEl ? "Online πλατφόρμα" : "Online Platform",
      text: isEl ? "Μετατρέψτε την επιχειρηματική ιδέα σας σε μια ψηφιακή πλατφόρμα που μπορεί να μεγαλώσει." : "Transform your business idea into a scalable digital platform, made around your workflow.",
      label: isEl ? "ΑΠΟ ΤΗΝ ΙΔΕΑ ΣΤΗΝ ΠΡΑΞΗ" : "FROM IDEA TO LAUNCH",
      href: "/" + lang + "/services/" + (isEl ? "villa-booking-engines" : "villa-booking-engines"),
      icon: CalendarDays,
      visual: "booking",
      features: isEl ? ["Από την ιδέα σε προϊόν έτοιμο για την αγορά", "Σχεδιασμός για ομαλή εμπειρία χρήστη", "Υποδομή για περισσότερους χρήστες"] : ["From concept to market-ready product", "Built for a seamless user experience", "Designed to handle growing user demand"],
    },
    {
      number: "03",
      title: isEl ? "Εφαρμογή κινητού" : "Mobile Application",
      text: isEl ? "Δώστε στους πελάτες σας άμεση πρόσβαση στις υπηρεσίες, τις κρατήσεις και τις χρήσιμες πληροφορίες." : "Give customers a simple way to reach your services, bookings and useful information on the move.",
      label: isEl ? "Η ΕΜΠΕΙΡΙΑ ΣΤΟ ΚΙΝΗΤΟ" : "YOUR SERVICE, ON THE MOVE",
      href: "/" + lang + "/services/boat-tours-transfers",
      icon: Smartphone,
      visual: "mobile",
      features: isEl ? ["Γρήγορη πρόσβαση από κάθε συσκευή", "Κρατήσεις και ενημερώσεις σε ένα σημείο", "Σχεδιασμός για την καθημερινή χρήση"] : ["Quick access from any device", "Bookings and updates in one place", "Designed for everyday use"],
    },
    {
      number: "04",
      title: isEl ? "Σχεδιασμός ιστοσελίδων" : "Website Design",
      text: isEl ? "Δημιουργήστε μια ξεκάθαρη online παρουσία που αναδεικνύει την επιχείρησή σας." : "Build a clear online presence that brings your business story and services to life.",
      label: isEl ? "Η ΠΑΡΟΥΣΙΑ ΣΑΣ ONLINE" : "YOUR BUSINESS ONLINE",
      href: "/" + lang + "/" + (isEl ? "κατασκευή-ιστοσελίδων-κέρκυρα" : "website-development-corfu"),
      icon: Globe,
      visual: "site",
      features: isEl ? ["Σχεδιασμός γύρω από την ταυτότητά σας", "Ξεκάθαρη πλοήγηση σε κινητό και υπολογιστή", "Σταθερή βάση για ταχύτητα και αναζήτηση"] : ["Design shaped around your identity", "Clear journeys across phone and desktop", "A strong foundation for speed and search"],
    },
  ];
  const activeServiceItem = services[activeService];
  const servicesBeforeActive = services.slice(0, activeService);
  const servicesAfterActive = services.slice(activeService + 1);

  const serviceStories = isEl
    ? [
        { number: "01", title: "Ιστοσελίδες που αφηγούνται την ιστορία σας.", category: "ΙΣΤΟΣΕΛΙΔΕΣ", description: "Μια προσεγμένη παρουσίαση της επιχείρησής σας, με σωστή εικόνα σε κινητό και υπολογιστή και ξεκάθαρο επόμενο βήμα για τον επισκέπτη.", bullets: ["Σχεδιασμός γύρω από την ταυτότητά σας", "Περιεχόμενο και πλοήγηση με σαφήνεια", "Τεχνική βάση για ταχύτητα και αναζήτηση"], visual: "web", href: "/" + lang + "/κατασκευή-ιστοσελίδων-κέρκυρα" },
        { number: "02", title: "Κρατήσεις με λιγότερα εμπόδια.", category: "ΚΡΑΤΗΣΕΙΣ & ΔΙΑΘΕΣΙΜΟΤΗΤΑ", description: "Βοηθήστε τους επισκέπτες να ανακαλύψουν την εμπειρία σας, να ελέγξουν ημερομηνίες και να προχωρήσουν σε απευθείας αίτημα ή κράτηση.", bullets: ["Κατάλογος υπηρεσιών, δωματίων ή εκδρομών", "Διαθεσιμότητα και επιλογή ημερομηνίας", "Σύνδεση με την κατάλληλη ροή κράτησης"], visual: "booking", href: "/" + lang + "/services/villa-booking-engines" },
        { number: "03", title: "Η εμπειρία του πελάτη, πάντα κοντά.", category: "ΕΜΠΕΙΡΙΕΣ ΓΙΑ ΚΙΝΗΤΑ", description: "Σχεδιάζουμε πρώτα για την οθόνη που χρησιμοποιούν οι πελάτες σας: με εύκολη πρόσβαση σε κρατήσεις, οδηγίες και χρήσιμες πληροφορίες.", bullets: ["Γρήγορη πρόσβαση από κινητό", "Χρήσιμες πληροφορίες πριν και κατά την επίσκεψη", "Καθαρή ροή από την ανακάλυψη στην επικοινωνία"], visual: "mobile", href: "/" + lang + "/services/boat-tours-transfers" },
        { number: "04", title: "Εργαλεία που απλοποιούν την καθημερινότητα.", category: "ΨΗΦΙΑΚΕΣ ΡΟΕΣ & ΥΠΟΣΤΗΡΙΞΗ", description: "Από μικρούς αυτοματισμούς μέχρι ειδικές λειτουργίες, οργανώνουμε τις επαναλαμβανόμενες εργασίες και υποστηρίζουμε την εξέλιξη του έργου σας.", bullets: ["Λιγότερη χειροκίνητη επανάληψη", "Σύνδεση των κατάλληλων εργαλείων", "Υποστήριξη και βελτιώσεις μετά την έναρξη"], visual: "workflow", href: "/" + lang + "/services/digital-transformation" },
      ]
    : [
        { number: "01", title: "Websites that tell your story.", category: "WEBSITE DESIGN", description: "A considered presentation of your business, working well across phones and desktops, with a clear next step for every visitor.", bullets: ["Design shaped around your identity", "Clear content and navigation", "A strong foundation for speed and search"], visual: "web", href: "/" + lang + "/website-development-corfu" },
        { number: "02", title: "Bookings with fewer barriers.", category: "BOOKING & AVAILABILITY", description: "Help visitors discover what you offer, check dates and continue to a direct enquiry or booking.", bullets: ["Listings for stays, services or trips", "Availability and date selection", "A booking flow suited to your operation"], visual: "booking", href: "/" + lang + "/services/villa-booking-engines" },
        { number: "03", title: "The customer experience, close at hand.", category: "MOBILE EXPERIENCES", description: "We design for the screen your customers use most, with easy access to bookings, directions and useful information.", bullets: ["Quick access on mobile", "Useful details before and during a visit", "A clear path from discovery to enquiry"], visual: "mobile", href: "/" + lang + "/services/boat-tours-transfers" },
        { number: "04", title: "Tools that make daily work simpler.", category: "DIGITAL WORKFLOWS & SUPPORT", description: "From small automations to tailored features, organise recurring tasks and keep your digital project moving forward.", bullets: ["Less repetitive manual work", "Connect the tools that fit", "Support and improvements after launch"], visual: "workflow", href: "/" + lang + "/services/digital-transformation" },
      ];

  const orderedServiceStories = [serviceStories[3], serviceStories[1], serviceStories[2], serviceStories[0]].map((story, index) => ({ ...story, number: "0" + (index + 1) }));

  const principles = isEl
    ? [
        ["01", "Πρώτα η επιχείρησή σας", "Ξεκινάμε από τον τρόπο που εργάζεστε και φτιάχνουμε μια λύση που ταιριάζει."],
        ["02", "Σχεδιασμός με σκοπό", "Κάθε σελίδα και λειτουργία βοηθά τον επισκέπτη να καταλάβει και να προχωρήσει."],
        ["03", "Δίπλα σας και μετά", "Συνεχίζουμε με υποστήριξη και βελτιώσεις μετά την έναρξη."],
      ]
    : [
        ["01", "Your business comes first", "We start with how you work and shape a solution around it."],
        ["02", "Design with a purpose", "Every page and feature helps visitors understand and take the next step."],
        ["03", "Here after launch", "We stay involved with support and improvements as you grow."],
      ];

  const process = isEl
    ? [
        ["01", "Ακούμε", "Συζητάμε τους στόχους, τους πελάτες και τις ανάγκες της επιχείρησής σας."],
        ["02", "Σχεδιάζουμε", "Ορίζουμε τις σελίδες, τη ροή και το περιεχόμενο πριν ξεκινήσει η ανάπτυξη."],
        ["03", "Υλοποιούμε", "Χτίζουμε, ελέγχουμε και βελτιώνουμε μαζί σε κάθε σημαντικό βήμα."],
        ["04", "Εξελισσόμαστε", "Δημοσιεύουμε και συνεχίζουμε με υποστήριξη και νέες ιδέες."],
      ]
    : [
        ["01", "Listen", "We discuss your goals, customers and the needs of your business."],
        ["02", "Plan", "We shape the pages, user journey and content before development begins."],
        ["03", "Build", "We create, review and improve together at every important step."],
        ["04", "Grow", "We launch and stay available for support and the next idea."],
      ];

  const industries = isEl
    ? [
        ["Φιλοξενία & καταλύματα", "Πληροφορίες διάσπαρτες σε πλατφόρμες", "Ιστοσελίδα, απευθείας αιτήματα & κρατήσεις"],
        ["Σκάφη & δραστηριότητες", "Αιτήματα σε μηνύματα και κλήσεις", "Διαδρομές, διαθεσιμότητα & εύκολη επικοινωνία"],
        ["Εστίαση & τοπικά προϊόντα", "Μενού και προϊόντα χωρίς ενιαία εικόνα", "Μια καθαρή εμπειρία για κινητό και υπολογιστή"],
        ["Υπηρεσίες & επαγγελματίες", "Οι πελάτες δυσκολεύονται να βρουν τις πληροφορίες", "Υπηρεσίες, συχνές ερωτήσεις & αιτήματα σε ένα μέρος"],
        ["Καταστήματα & ηλεκτρονικές πωλήσεις", "Παραγγελίες και προϊόντα σε διαφορετικά κανάλια", "Μια οργανωμένη βιτρίνα για τα προϊόντα σας"],
        ["Νέες ιδέες & startups", "Μια ιδέα που χρειάζεται σωστή ψηφιακή βάση", "Από την πρώτη έκδοση σε μια εμπειρία έτοιμη να μεγαλώσει"],
      ]
    : [
        ["Hospitality & stays", "Information scattered across platforms", "A website, direct enquiries and booking tools"],
        ["Boats & experiences", "Enquiries split across messages and calls", "Routes, availability and simpler contact"],
        ["Food & local products", "Menus and products without one clear home", "A polished experience on every screen"],
        ["Services & professionals", "Customers struggle to find the right information", "Services, FAQs and enquiries in one place"],
        ["Shops & online sales", "Products and orders spread across channels", "An organised storefront for your products"],
        ["New ideas & startups", "A concept that needs a solid digital foundation", "From first release to an experience ready to grow"],
      ];
  const coverage = isEl
    ? ["Κέρκυρα", "Παξοί", "Λευκάδα", "Κεφαλονιά", "Ζάκυνθος", "Ήπειρος", "Αθήνα", "Όλη η Ελλάδα"]
    : ["Corfu", "Paxos", "Lefkada", "Kefalonia", "Zakynthos", "Epirus", "Athens", "All Greece"];
  const caseStudies = isEl
    ? [
        ["Marcopolo Hotel", "Φιλοξενία · Γουβιά Κέρκυρας", "Ιστοσελίδα ξενοδοχείου με έμφαση στην οπτική παρουσίαση και στις απευθείας κρατήσεις.", "https://marcopolocorfu.com"],
        ["AEOLINA Luxury Villas", "Βίλες · Κέρκυρα", "Παρουσίαση βιλών και μηχανή κρατήσεων με συγχρονισμό διαθεσιμότητας.", "https://aeolinavillas.com"],
        ["ion-boats", "Σκάφη · Κέρκυρα & Παξοί", "Εκδρομές, επιλογή πακέτων και online κρατήσεις για θαλάσσιες εμπειρίες.", "https://ion-boats.com"],
        ["Corfu Transfers", "Μεταφορές · Κέρκυρα", "Σύστημα κρατήσεων με προγραμματισμό παραλαβών και τιμολόγηση διαδρομών.", "https://corfutransfersapp.com"],
      ]
    : [
        ["Marcopolo Hotel", "Hospitality · Gouvia, Corfu", "A hotel website focused on visual storytelling and direct reservations.", "https://marcopolocorfu.com"],
        ["AEOLINA Luxury Villas", "Villas · Corfu", "A villa website and booking engine with availability synchronisation.", "https://aeolinavillas.com"],
        ["ion-boats", "Boats · Corfu & Paxos", "Trip discovery, package selection and online booking for sea experiences.", "https://ion-boats.com"],
        ["Corfu Transfers", "Transfers · Corfu", "A booking system with pickup scheduling and route pricing.", "https://corfutransfersapp.com"],
      ];
  const websiteShowcase = isEl
    ? [
        ["Marcopolo Hotel", "Φιλοξενία · Κέρκυρα", "Παρουσίαση boutique ξενοδοχείου στα Γουβιά με άμεση πρόσβαση στις πληροφορίες διαμονής.", "marcopolocorfu.com"],
        ["AEOLINA Luxury Villas", "Βίλες · Κέρκυρα", "Ανάδειξη βιλών και της εμπειρίας διαμονής, με δυνατότητα απευθείας κράτησης.", "aeolinavillas.com"],
        ["SeaMemories360", "Θαλάσσιες εμπειρίες · Κέρκυρα", "Snorkeling, υποβρύχιο βίντεο και sea scooter σε μία ενιαία εμπειρία online.", "seamemories360.com"],
      ]
    : [
        ["Marcopolo Hotel", "Hospitality · Corfu", "A boutique hotel website in Gouvia, with clear access to stay information.", "marcopolocorfu.com"],
        ["AEOLINA Luxury Villas", "Villas · Corfu", "A showcase for the villas and the stay experience, with direct booking options.", "aeolinavillas.com"],
        ["SeaMemories360", "Sea experiences · Corfu", "Snorkelling, underwater video and sea scooter hire in one online experience.", "seamemories360.com"],
      ];

  return (
    <div className="corfu-after-intro">
      <section id="district" className="cd-section cd-serve" aria-labelledby="cd-serve-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΣΧΕΔΙΑΣΜΕΝΟ ΓΙΑ ΤΗΝ ΚΕΡΚΥΡΑ" : "MADE FOR CORFU"}<span className="cd-kicker-meta">IONIAN ISLANDS · 39° 37′ N</span></div>
          <div className="cd-section-heading cd-serve-heading">
            <div className="cd-serve-heading-copy">
              <h2 id="cd-serve-title">{isEl ? <>Η ΕΠΙΧΕΙΡΗΣΗ ΣΑΣ.<br /><em>Η ΠΡΩΤΗ ΕΝΤΥΠΩΣΗ.</em></> : <>YOUR BUSINESS.<br /><em>THE FIRST IMPRESSION.</em></>}</h2>
              <p>{isEl ? "Από τη φιλοξενία και τις εκδρομές μέχρι την τοπική αγορά, δημιουργούμε ψηφιακές εμπειρίες που κάνουν την επόμενη κίνηση απλή." : "From hospitality and boat trips to local businesses, we build digital experiences that make the next step simple."}</p>
            </div>
            <div className="cd-serve-pixel-art" role="img" aria-label={isEl ? "Κινούμενη απεικόνιση του περιγράμματος της Κέρκυρας από χρωματιστά pixels" : "Moving pixel illustration of Corfu's coastline"}>
              <MovingPixels />
              <span className="cd-pixel-badge">CORFU<i /></span>
              <span className="cd-pixel-label">CORFU DIGITAL <i>·</i> IONIAN ISLANDS</span>
              <span className="cd-pixel-coordinate">39° 37′ N · 19° 55′ E</span>
              <a className="cd-pixel-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
            </div>
          </div>

          <div className="cd-audience-layout">
            <div className="cd-audience-tabs" role="tablist" aria-label={isEl ? "Επιλέξτε τον κλάδο σας" : "Choose your business type"}>
              {audiences[language].map((item, index) => (
                <button key={item.name} type="button" role="tab" aria-selected={activeAudience === index} aria-controls="cd-audience-panel" className={activeAudience === index ? "is-active" : ""} onClick={() => setActiveAudience(index)}>
                  <span className="cd-audience-icon">{(() => { const AudienceIcon = [Sparkles, Globe, Factory, Rocket][index]; return <AudienceIcon size={20} />; })()}</span><strong>{item.name}</strong><ArrowUpRight size={17} /><i className="cd-audience-progress"><i style={{ width: `${(index + 1) * 25}%` }} /></i>
                </button>
              ))}
            </div>
            <div id="cd-audience-panel" className="cd-audience-panel" role="tabpanel">
              <div className="cd-audience-copy">
                <div className="cd-mini-label"><Icon size={16} />{isEl ? "ΨΗΦΙΑΚΕΣ ΛΥΣΕΙΣ" : "DIGITAL SOLUTIONS"}</div>
                <h3>{active.summary}</h3>
                <p>{active.description}</p>
                <a href="#services" className="cd-inline-link">{isEl ? "Δείτε πώς βοηθάμε" : "Explore how we help"} <ArrowRight size={16} /></a>
              </div>
              <div className="cd-product-preview">
                <div className="cd-flow-heading"><span>{isEl ? "ΧΕΙΡΟΚΙΝΗΤΑ" : "MANUAL"}</span><i />{isEl ? "ΨΗΦΙΑΚΟ ΣΥΣΤΗΜΑ" : "DIGITAL SYSTEM"}</div>
                <div className="cd-flow-stages">
                  <div className="cd-manual-stage">
                    <div className="cd-paper-card"><span className="cd-paper-lines" /><span className="cd-paper-lines" /><span className="cd-paper-lines short" /><b>✎</b></div>
                    <strong>{isEl ? "Χειροκίνητα" : "Manual"}</strong>
                    <small>{active.manual}</small>
                  </div>
                  <span className="cd-flow-arrow"><ArrowRight size={24} /></span>
                  <div className="cd-digital-stage">
                    <div className="cd-dashboard" key={activeAudience}>
                      <div className="cd-dashboard-head"><strong>{active.product}</strong><span><i />{isEl ? "Σε λειτουργία" : "Live"}</span></div>
                      <div className="cd-dashboard-stats">{active.stats.map((value, index) => <div key={value + index}><small>{active.statLabels[index]}</small><strong>{value}</strong></div>)}</div>
                      <div className="cd-dashboard-chart" aria-hidden="true">{[[42, 62, 49, 78, 57, 94], [55, 82, 61, 94, 70, 88], [48, 72, 55, 86, 62, 94], [35, 50, 68, 58, 84, 98]][activeAudience].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>
                      <div className="cd-dashboard-activity">{active.steps.map((step, index) => <div key={step}><span>{step}</span><b>{active.activityValues[index]}</b></div>)}</div>
                    </div>
                    <strong>{isEl ? "Ψηφιακό σύστημα" : "Digital system"}</strong>
                    <small>{isEl ? "Ένα σημείο, ενημέρωση σε πραγματικό χρόνο" : "One place, real-time updates"}</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="cd-audience-foot"><span>{isEl ? "ΨΗΦΙΑΚΑ ΕΡΓΑΛΕΙΑ ΓΙΑ ΠΡΑΓΜΑΤΙΚΕΣ ΕΠΙΧΕΙΡΗΣΕΙΣ" : "DIGITAL TOOLS FOR REAL BUSINESSES"}</span><span>01 — 04</span></div>
        </div>
      </section>

      <section id="services" className="cd-section cd-services" aria-labelledby="cd-services-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΟΙ ΥΠΗΡΕΣΙΕΣ ΜΑΣ" : "OUR SERVICES"}</div>
          <div className="cd-section-heading cd-heading-split cd-services-heading">
            <h2 id="cd-services-title">{isEl ? <>Τέσσερις τρόποι<br /><em>να σας βοηθήσουμε.</em></> : <>Four ways we<br /><em>build for you.</em></>}</h2>
            <p>{isEl ? "Από τα συστήματα που οργανώνουν την επιχείρησή σας μέχρι τις εφαρμογές για τους πελάτες σας, κάθε λύση σχεδιάζεται γύρω από τον τρόπο που εργάζεστε." : "From the systems that keep your business moving to the app in your customer’s pocket, each solution is designed around the way you work."}</p>
          </div>
          <div className={`cd-service-showcase cd-service-showcase-${activeService}`} aria-label={isEl ? "Επιλέξτε υπηρεσία" : "Choose a service"}>
            {servicesBeforeActive.map((service) => <button className="cd-service-side" type="button" onMouseMove={() => setActiveService(Number(service.number) - 1)} onFocus={() => setActiveService(Number(service.number) - 1)} onClick={() => setActiveService(Number(service.number) - 1)} aria-pressed={false} aria-label={service.title} key={service.number}><span>{service.number}</span><strong>{service.title}</strong></button>)}
            <article className={`cd-service-feature cd-service-feature-${activeService}`} key={activeService}>
              <div className="cd-service-feature-copy">
                <span className="cd-feature-index">{activeServiceItem.number} / 04</span>
                <h3>{activeServiceItem.title}</h3>
                <p>{activeServiceItem.text}</p>
                <ul>{activeServiceItem.features.map((feature) => <li key={feature}><i />{feature}</li>)}</ul>
                <a href={activeServiceItem.href} className="cd-feature-link">{isEl ? "ΕΞΕΡΕΥΝΗΣΤΕ" : "EXPLORE " + activeServiceItem.title} <span><ArrowUpRight size={17} /></span></a>
              </div>
              <div className="cd-service-feature-visual" aria-label={activeServiceItem.title + " preview"}>
                {activeServiceItem.visual === "booking" && <>
                  <div className="cd-mock-browser"><div className="cd-mock-browser-top"><span /><span /><span /><small>book.yourbrand.gr</small></div><div className="cd-booking-ui"><div className="cd-booking-ui-head"><strong>{isEl ? "Κλείστε ραντεβού" : "Book a session"}</strong><span>{isEl ? "ΑΝΟΙΧΤΟ" : "OPEN NOW"}</span></div><div className="cd-booking-days">{(isEl ? [["Δευ", "6"], ["Τρι", "7"], ["Τετ", "8"], ["Πεμ", "9"], ["Παρ", "10"]] : [["Mon", "6"], ["Tue", "7"], ["Wed", "8"], ["Thu", "9"], ["Fri", "10"]]).map(([day, date], index) => <div className={index === 3 ? "selected" : ""} key={day}><small>{day}</small><b>{date}</b></div>)}</div><div className="cd-booking-times">{["9:00", "10:00", "11:00", "14:00", "15:30", "17:00"].map((time, index) => <span className={index === 2 ? "selected" : index === 0 || index === 4 ? "unavailable" : ""} key={time}>{time}</span>)}</div><button type="button">{isEl ? "Επιβεβαίωση κράτησης" : "Confirm booking"}</button></div></div>
                  <div className="cd-booking-notice"><i /><span><strong>{isEl ? "Νέα κράτηση" : "New booking"}</strong><small>{isEl ? "Πεμ 9 · 11:00 · Aishah R." : "Thu 9 · 11:00 · Aishah R."}</small></span></div>
                </>}
                {activeServiceItem.visual === "flow" && <div className="cd-feature-erp"><div className="cd-erp-head"><strong>{isEl ? "Επιχειρησιακό σύστημα" : "Operations system"}</strong><span>LIVE</span></div><div className="cd-erp-metrics"><span><small>{isEl ? "Παραγγελίες" : "Orders"}</small><b>128</b></span><span><small>{isEl ? "Απόθεμα" : "Inventory"}</small><b>627</b></span><span><small>{isEl ? "Ολοκληρώθηκαν" : "Complete"}</small><b>96%</b></span></div><div className="cd-erp-flow">{(isEl ? ["Νέο αίτημα", "Αυτόματη ενημέρωση", "Επιβεβαίωση πελάτη"] : ["New enquiry", "Automatic update", "Customer confirmation"]).map((label, index) => <div key={label}><i>0{index + 1}</i><strong>{label}</strong><Check size={15} /></div>)}</div></div>}
                {activeServiceItem.visual === "mobile" && <div className="cd-feature-phone"><div className="cd-phone-speaker" /><div className="cd-phone-screen"><span className="cd-phone-kicker">CORFU · GREECE</span><strong>{isEl ? "Η επόμενη εμπειρία σας" : "Your next experience"}</strong><div className="cd-phone-scene" /><small>{isEl ? "Κρουαζιέρα στους Παξούς" : "Paxos island cruise"}</small><button type="button">{isEl ? "ΔΕΙΤΕ ΔΙΑΘΕΣΙΜΟΤΗΤΑ" : "CHECK AVAILABILITY"} <ArrowRight size={13} /></button></div></div>}
                {activeServiceItem.visual === "site" && <div className="cd-feature-website"><div className="cd-website-top"><i /><i /><i /><span>yourstay.gr</span></div><div className="cd-website-hero"><small>CORFU · GREECE</small><strong>{isEl ? "Η διαμονή σας, όπως την ονειρευτήκατε." : "Your stay, just as you imagined."}</strong><span>{isEl ? "ΑΝΑΚΑΛΥΨΤΕ ΤΟ ΚΑΤΑΛΥΜΑ" : "DISCOVER YOUR STAY"}　↗</span></div><div className="cd-website-cards"><i /><i /><i /></div></div>}
              </div>
            </article>
            {servicesAfterActive.map((service) => <button className="cd-service-side" type="button" onMouseMove={() => setActiveService(Number(service.number) - 1)} onFocus={() => setActiveService(Number(service.number) - 1)} onClick={() => setActiveService(Number(service.number) - 1)} aria-pressed={false} aria-label={service.title} key={service.number}><span>{service.number}</span><strong>{service.title}</strong></button>)}
          </div>
        </div>
      </section>

      <section className="cd-service-stories" aria-label={isEl ? "Αναλυτικά οι ψηφιακές υπηρεσίες" : "Explore our services in detail"}>
        <div className="cd-wrap cd-service-stories-heading">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΠΩΣ ΓΙΝΕΤΑΙ ΠΡΑΞΗ" : "WHAT IT LOOKS LIKE IN PRACTICE"}<span className="cd-kicker-meta">DESIGN · BUILD · SUPPORT</span></div>
        </div>
        {orderedServiceStories.map((story, index) => <article className={"cd-service-story " + (index % 2 ? "cd-service-story-reverse" : "")} key={story.number}>
          <div className="cd-wrap cd-service-story-layout">
            <div className="cd-service-story-copy"><span className="cd-story-number">{story.number} / 04</span><span className="cd-story-category">{story.category}</span><h2>{story.title}</h2><p>{story.description}</p><ul>{story.bullets.map((bullet) => <li key={bullet}><Check size={15} />{bullet}</li>)}</ul><a href={story.href} className="cd-story-link">{isEl ? "ΜΑΘΕΤΕ ΠΕΡΙΣΣΟΤΕΡΑ" : "EXPLORE THIS SERVICE"} <ArrowUpRight size={16} /></a></div>
            <div className={"cd-story-visual cd-story-visual-" + story.visual} aria-hidden="true">
              {story.visual === "web" && <div className="cd-story-browser"><div className="cd-story-browser-bar"><i /><i /><i /><span>yourstay.gr</span></div><div className="cd-story-web-hero"><small>CORFU · GREECE</small><strong>{isEl ? "Η διαμονή σας, όπως την ονειρευτήκατε." : "Your stay, just as you imagined."}</strong><span>{isEl ? "ΑΝΑΚΑΛΥΨΤΕ ΤΟ ΚΑΤΑΛΥΜΑ" : "DISCOVER YOUR STAY"}　↗</span></div><div className="cd-story-web-cards"><i /><i /><i /></div></div>}
              {story.visual === "booking" && <div className="cd-story-booking"><div className="cd-story-booking-top"><span>{isEl ? "ΔΙΑΘΕΣΙΜΟΤΗΤΑ" : "AVAILABILITY"}</span><b>{isEl ? "ΙΟΥΝΙΟΣ" : "JUNE"} 2026　‹　›</b></div><div className="cd-story-booking-grid">{["Δ", "Τ", "Τ", "Π", "Π", "Σ", "Κ", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21"].map((day, i) => <i className={i === 11 ? "selected" : ""} key={i}>{day}</i>)}</div><div className="cd-story-booking-action">{isEl ? "ΕΠΙΛΟΓΗ ΗΜΕΡΟΜΗΝΙΩΝ" : "CHOOSE YOUR DATES"} <ArrowRight size={14} /></div></div>}
              {story.visual === "mobile" && <div className="cd-story-phone"><div className="cd-phone-speaker" /><div className="cd-phone-photo" /><small>YOUR CORFU GUIDE</small><strong>{isEl ? "Η εμπειρία σας" : "Your experience"}</strong><span>{isEl ? "Σκάφος · Παξοί · 09:30" : "Boat trip · Paxos · 09:30"}</span><div className="cd-phone-button">{isEl ? "ΠΡΟΒΟΛΗ ΚΡΑΤΗΣΗΣ" : "VIEW BOOKING"}</div><div className="cd-phone-toast"><Check size={14} /> {isEl ? "Η κράτησή σας είναι έτοιμη" : "Your booking is ready"}</div></div>}
              {story.visual === "workflow" && <div className="cd-story-flow"><div><span>01</span><b>{isEl ? "Νέο αίτημα" : "New enquiry"}</b><i>↘</i></div><div><span>02</span><b>{isEl ? "Αυτόματη ενημέρωση" : "Automatic update"}</b><i>↘</i></div><div><span>03</span><b>{isEl ? "Επιβεβαίωση πελάτη" : "Customer confirmation"}</b><Check size={17} /></div><small>{isEl ? "ΜΙΑ ΠΙΟ ΟΜΑΛΗ ΡΟΗ ΕΡΓΑΣΙΑΣ" : "A SMOOTHER WORKFLOW"}</small></div>}
            </div>
          </div>
        </article>)}
      </section>

      <section className="cd-section cd-work" aria-labelledby="cd-work-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΕΝΔΕΙΚΤΙΚΕΣ ΚΑΤΕΥΘΥΝΣΕΙΣ" : "DIGITAL IDEAS FOR THE IONIAN"}<span className="cd-kicker-meta">MADE FOR LOCAL BUSINESS</span></div>
          <div className="cd-section-heading cd-heading-split">
            <h2 id="cd-work-title">{isEl ? <>ΨΗΦΙΑΚΕΣ ΙΔΕΕΣ<br /><em>ΜΕ ΤΟΠΙΚΟ ΧΑΡΑΚΤΗΡΑ.</em></> : <>DIGITAL IDEAS<br /><em>WITH A SENSE OF PLACE.</em></>}</h2>
            <p>{isEl ? "Ενδεικτικές κατευθύνσεις για ιστοσελίδες και ψηφιακά εργαλεία που αναδεικνύουν τη φιλοξενία και τις εμπειρίες στα νησιά μας." : "A few directions for websites and digital tools shaped around hospitality and experiences across the islands."}</p>
          </div>
          <div className="cd-work-grid">
            {[
              { image: "/images/district/hotel-modern.jpg", category: isEl ? "ΦΙΛΟΞΕΝΙΑ · ΚΕΡΚΥΡΑ" : "HOSPITALITY · CORFU", title: isEl ? "Μια διαμονή που αρχίζει online." : "A stay that starts online.", link: "/" + lang + "/services/hotel-websites", tag: "01" },
              { image: "/images/district/boats-modern.jpg", category: isEl ? "ΣΚΑΦΗ · ΙΟΝΙΟ" : "BOATS · IONIAN", title: isEl ? "Εμπειρίες που μένουν μαζί σας." : "Experiences worth remembering.", link: "/" + lang + "/services/boat-tours-transfers", tag: "02" },
              { image: "/images/district/experiences-modern.jpg", category: isEl ? "ΤΑΞΙΔΙΑ · ΕΛΛΑΔΑ" : "TRAVEL · GREECE", title: isEl ? "Η επόμενη ιστορία σας ξεκινά εδώ." : "Your next story begins here.", link: "/" + lang + "/services/digital-transformation", tag: "03" },
            ].map((item) => (
              <a className="cd-work-card" href={item.link} key={item.tag}>
                <div className="cd-work-image"><Image src={item.image} alt="" fill sizes="(max-width: 760px) 92vw, 30vw" /><span className="cd-work-number">{item.tag}</span><span className="cd-work-arrow"><ArrowUpRight size={18} /></span></div>
                <div className="cd-work-copy"><span>{item.category}</span><h3>{item.title}</h3></div>
              </a>
            ))}
          </div>
          <a className="cd-text-link" href={"/" + lang + "/case-studies"}>{isEl ? "ΔΕΙΤΕ ΤΙΣ ΥΠΗΡΕΣΙΕΣ ΜΑΣ" : "EXPLORE OUR SERVICES"} <ArrowUpRight size={17} /></a>
        </div>
      </section>

      <section className="cd-section cd-case-studies" aria-labelledby="cd-case-studies-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΕΡΓΑ ΣΕ ΛΕΙΤΟΥΡΓΙΑ" : "PROJECTS IN THE REAL WORLD"}<span className="cd-kicker-meta">CORFU · IONIAN ISLANDS</span></div>
          <div className="cd-section-heading cd-heading-split">
            <h2 id="cd-case-studies-title">{isEl ? <>ΨΗΦΙΑΚΑ ΕΡΓΑ<br /><em>ΓΙΑ ΠΡΑΓΜΑΤΙΚΕΣ ΕΠΙΧΕΙΡΗΣΕΙΣ.</em></> : <>DIGITAL PROJECTS<br /><em>AT WORK IN CORFU.</em></>}</h2>
            <p>{isEl ? "Ιστοσελίδες και συστήματα που έχουν δημιουργηθεί για επιχειρήσεις φιλοξενίας, εμπειριών και μεταφορών στην Κέρκυρα." : "Websites and systems built for hospitality, experiences and transport businesses in Corfu."}</p>
          </div>
          <div className="cd-case-grid">
            {caseStudies.map(([name, category, description, href], index) => <a href={href} target="_blank" rel="noreferrer" className="cd-case-card" key={name}>
              <div className="cd-case-preview" aria-hidden="true"><span className="cd-case-browser"><i /><i /><i /><b>{name.toLowerCase().replaceAll(" ", "")}</b><ArrowUpRight size={15} /></span><span className={"cd-case-screen cd-case-screen-" + index}><strong>{name}</strong><i /><i /><small>{index === 0 ? "STAY · DISCOVER · BOOK" : index === 1 ? "YOUR PRIVATE ESCAPE" : index === 2 ? "EXPLORE THE IONIAN" : "ARRIVE WITH EASE"}</small></span></div>
              <span className="cd-case-category">{category}</span><h3>{name}</h3><p>{description}</p><span className="cd-case-visit">{isEl ? "ΕΠΙΣΚΕΦΘΕΙΤΕ ΤΟ PROJECT" : "VISIT PROJECT"} <ArrowUpRight size={15} /></span>
            </a>)}
          </div>
          <a className="cd-text-link cd-case-all" href={"/" + lang + "/case-studies"}>{isEl ? "ΔΕΙΤΕ ΟΛΑ ΤΑ ΕΡΓΑ" : "SEE ALL PROJECTS"} <ArrowUpRight size={17} /></a>
        </div>
      </section>

      <section className="cd-section cd-websites" aria-labelledby="cd-websites-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΙΣΤΟΣΕΛΙΔΕΣ ΣΕ ΛΕΙΤΟΥΡΓΙΑ" : "WEBSITES IN THE WILD"}<span className="cd-kicker-meta">SELECTED WEBSITE WORK</span></div>
          <div className="cd-section-heading cd-heading-split">
            <h2 id="cd-websites-title">{isEl ? <>ΙΣΤΟΣΕΛΙΔΕΣ ΠΟΥ<br /><em>ΑΝΑΔΕΙΚΝΥΟΥΝ ΤΗΝ ΕΠΙΧΕΙΡΗΣΗ.</em></> : <>WEBSITES THAT<br /><em>BRING THE BUSINESS TO LIFE.</em></>}</h2>
            <p>{isEl ? "Δείτε πώς παρουσιάζουμε δωμάτια, βίλες και θαλάσσιες εκδρομές για να διευκολύνουμε την κράτηση." : "See how guests can choose a room in Gouvia, check villa availability or plan a day on the water."}{" "}
              <a className="cd-inline-link" href={isEl ? "/el/κατασκευή-ιστοσελίδων-κέρκυρα" : "/en/website-development-corfu"}>
                {isEl ? "Κατασκευή ιστοσελίδων στην Κέρκυρα" : "Web development in Corfu"} <ArrowRight size={16} />
              </a>
            </p>
          </div>
          <div className="cd-website-grid">
            {websiteShowcase.map(([name, category, description, domain], index) => <a className="cd-website-card" href={"https://" + domain} target="_blank" rel="noreferrer" key={name}>
              <div className={"cd-website-screen cd-website-screen-" + index} aria-hidden="true"><div className="cd-website-browser"><i /><i /><i /><span>{domain}</span></div><div className="cd-website-screen-content"><small>{index === 0 ? "GOUVIA, CORFU" : index === 1 ? "IONIAN ISLANDS" : "DISCOVER THE SEA"}</small><strong>{name}</strong><i /><span>{isEl ? "ΑΝΑΚΑΛΥΨΤΕ ΠΕΡΙΣΣΟΤΕΡΑ" : "DISCOVER MORE"}　↗</span></div></div>
              <span className="cd-website-category">{category}</span><h3>{name}</h3><p>{description}</p><span className="cd-website-link">{isEl ? "ΑΝΟΙΞΤΕ ΤΗΝ ΙΣΤΟΣΕΛΙΔΑ" : "OPEN WEBSITE"} <ArrowUpRight size={15} /></span>
            </a>)}
          </div>
        </div>
      </section>

      <section id="about" className="cd-section cd-why" aria-labelledby="cd-why-title">
        <div className="cd-wrap">
          <div className="cd-why-header">
            <div><div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΓΙΑΤΙ CORFU DIGITAL" : "WHY CORFU DIGITAL"}</div><h2 id="cd-why-title">{isEl ? <>ΦΤΙΑΓΜΕΝΟ ΓΙΑ ΕΣΑΣ.<br /><em>ΜΕ ΦΡΟΝΤΙΔΑ.</em></> : <>BUILT AROUND YOU.<br /><em>BUILT TO LAST.</em></>}</h2></div>
            <p>{isEl ? "Δεν ξεκινάμε από ένα έτοιμο πακέτο. Ξεκινάμε από εσάς, τους πελάτες σας και όσα θέλετε να πετύχετε." : "We do not start with a package. We start with you, your customers and what you want to achieve."}</p>
          </div>
          <div className="cd-principles">
            {principles.map(([number, title, text]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div><ArrowUpRight size={18} /></article>)}
          </div>
          <div className="cd-local-note"><span><MapPin size={17} />{isEl ? "Με βάση την Κέρκυρα" : "Based in Corfu"}</span><span>{isEl ? "Συνεργασία σε όλη την Ελλάδα" : "Working across Greece"}</span><span>GR · 39° 37′ N</span></div>
        </div>
      </section>

      <section className="cd-section cd-industries" aria-labelledby="cd-industries-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΚΛΑΔΟΙ ΠΟΥ ΓΝΩΡΙΖΟΥΜΕ" : "INDUSTRIES WE SERVE"}<span className="cd-kicker-meta">IONIAN · GREECE</span></div>
          <div className="cd-section-heading cd-heading-split">
            <h2 id="cd-industries-title">{isEl ? <>ΟΠΟΥ Η ΚΑΘΗΜΕΡΙΝΗ<br /><em>ΔΟΥΛΕΙΑ ΓΙΝΕΤΑΙ ONLINE.</em></> : <>WHERE EVERYDAY WORK<br /><em>MOVES ONLINE.</em></>}</h2>
            <p>{isEl ? "Κάθε κλάδος έχει τις δικές του ανάγκες. Σχεδιάζουμε εμπειρίες που κάνουν τα επόμενα βήματα πιο ξεκάθαρα για εσάς και τους πελάτες σας." : "Every industry has its own needs. We shape digital experiences that make the next step clearer for your team and your customers."}</p>
          </div>
          <div className="cd-industry-grid">
            {industries.map(([name, before, after], index) => <article key={name}>
              <span className="cd-industry-number">0{index + 1}</span><h3>{name}</h3>
              <p><span>{isEl ? "ΣΗΜΕΡΑ" : "TODAY"}</span>{before}</p>
              <p className="cd-industry-after"><span>{isEl ? "ΜΕ ΜΙΑ ΚΑΛΥΤΕΡΗ ΡΟΗ" : "A CLEARER WAY"}</span>{after}</p>
            </article>)}
          </div>
        </div>
      </section>

      <section className="cd-section cd-coverage" aria-labelledby="cd-coverage-title">
        <div className="cd-wrap cd-coverage-layout">
          <div>
            <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "Η ΒΑΣΗ ΜΑΣ" : "WHERE WE WORK"}<span className="cd-kicker-meta">39° 37′ N · 19° 55′ E</span></div>
            <h2 id="cd-coverage-title">{isEl ? <>ΜΕ ΒΑΣΗ ΤΗΝ ΚΕΡΚΥΡΑ.<br /><em>ΔΙΠΛΑ ΣΑΣ ΠΑΝΤΟΥ.</em></> : <>BASED IN CORFU.<br /><em>HERE WHEREVER YOU ARE.</em></>}</h2>
            <p>{isEl ? "Η Corfu Digital βρίσκεται στην Κέρκυρα και συνεργάζεται με επιχειρήσεις σε όλη την Ελλάδα. Η επικοινωνία και η παρουσίαση της δουλειάς γίνονται εύκολα, όπου κι αν βρίσκεστε." : "Corfu Digital is based on the island and works with businesses across Greece. We make collaboration and project reviews easy wherever you are."}</p>
            <div className="cd-coverage-places">{coverage.map((place) => <span key={place}>{place}</span>)}</div>
            <a className="cd-text-link cd-coverage-link" href="#contact">{isEl ? "ΜΙΛΗΣΤΕ ΜΑΖΙ ΜΑΣ" : "LET’S TALK ABOUT YOUR PROJECT"} <ArrowUpRight size={17} /></a>
          </div>
          <div className="cd-coverage-map" role="img" aria-label={isEl ? "Στατική γραφική απεικόνιση της Κέρκυρας και του Ιονίου" : "Static illustration of Corfu and the Ionian Sea"}>
            <div className="cd-static-island cd-static-corfu" />
            <div className="cd-static-island cd-static-paxos" />
            <div className="cd-static-island cd-static-mainland" />
            <span className="cd-static-pin"><MapPin size={18} /></span>
            <span className="cd-static-label">CORFU DIGITAL <i>·</i> CORFU</span>
            <span className="cd-static-coordinate">39° 37′ N · 19° 55′ E</span>
          </div>
        </div>
      </section>

      <section className="cd-section cd-process" aria-labelledby="cd-process-title">
        <div className="cd-wrap">
          <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΠΩΣ ΔΟΥΛΕΥΟΥΜΕ" : "HOW WE WORK"}<span className="cd-kicker-meta">FROM FIRST CHAT TO LAUNCH</span></div>
          <div className="cd-section-heading cd-heading-split">
            <h2 id="cd-process-title">{isEl ? <>ΑΠΟ ΤΗΝ ΙΔΕΑ<br /><em>ΣΤΗΝ ΕΜΠΕΙΡΙΑ.</em></> : <>FROM FIRST IDEA<br /><em>TO A BETTER EXPERIENCE.</em></>}</h2>
            <p>{isEl ? "Μια καθαρή και συνεργατική διαδικασία, ώστε να ξέρετε τι ακολουθεί σε κάθε στάδιο." : "A clear, collaborative process, so you know what comes next at every stage."}</p>
          </div>
          <div className="cd-process-grid">{process.map(([number, title, text]) => <article key={number}><div className="cd-process-line"><span>{number}</span><i /></div><h3>{title}</h3><p>{text}</p></article>)}</div>
        </div>
      </section>

      <section id="project" className="cd-section cd-project" aria-labelledby="cd-project-title">
        <div className="cd-wrap cd-project-wrap">
          <div className="cd-project-copy">
            <div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "Η ΕΠΟΜΕΝΗ ΙΔΕΑ" : "YOUR NEXT PROJECT"}</div>
            <h2 id="cd-project-title">{isEl ? <>ΤΙ ΘΕΛΕΤΕ<br /><em>ΝΑ ΔΗΜΙΟΥΡΓΗΣΟΥΜΕ;</em></> : <>WHAT SHALL<br /><em>WE CREATE TOGETHER?</em></>}</h2>
            <p>{isEl ? "Επιλέξτε αυτό που χρειάζεστε και πείτε μας λίγα λόγια για την επιχείρησή σας." : "Choose what you have in mind and tell us a little about your business."}</p>
            <div className="cd-project-options" role="group" aria-label={isEl ? "Επιλέξτε έργο" : "Choose a project"}>
              {projects.map((project, index) => <button key={project} type="button" className={activeProject === index ? "is-selected" : ""} aria-pressed={activeProject === index} onClick={() => setActiveProject(index)}><span>0{index + 1}</span><strong>{project}</strong><span>{activeProject === index ? "−" : "+"}</span></button>)}
            </div>
          </div>
          <div className="cd-project-detail">
            <div className="cd-project-art" aria-hidden="true"><div className="cd-project-orbit cd-orbit-one" /><div className="cd-project-orbit cd-orbit-two" /><div className="cd-project-window"><span><i /><i /><i /></span><div><b>Corfu Digital</b><small>{projects[activeProject]}</small></div><div className="cd-project-chart"><i /><i /><i /><i /><i /><i /></div></div><div className="cd-project-star">✳</div></div>
            <span className="cd-project-number">0{activeProject + 1} / {isEl ? "ΕΠΙΛΕΓΜΕΝΟ ΕΡΓΟ" : "PROJECT SELECTED"}</span>
            <h3>{projects[activeProject]}</h3><p>{projectDescriptions[activeProject]}</p>
            <a className="cd-button cd-button-dark" href={"mailto:info@corfudigital.com?subject=" + requestSubject + "&body=" + requestBody}>{isEl ? "ΑΣ ΤΟ ΣΥΖΗΤΗΣΟΥΜΕ" : "LET’S DISCUSS IT"} <ArrowUpRight size={17} /></a>
          </div>
        </div>
      </section>

      <div className="cd-faq"><WebsiteFaq /></div>

      <section id="contact" className="cd-section cd-contact" aria-labelledby="cd-contact-title">
        <div className="cd-wrap cd-contact-wrap">
          <div><div className="cd-kicker"><span className="cd-kicker-dot" />{isEl ? "ΑΠΟ ΤΗΝ ΚΕΡΚΥΡΑ, ΜΕ ΦΡΟΝΤΙΔΑ" : "FROM CORFU, WITH CARE"}</div><h2 id="cd-contact-title">{isEl ? <>Η ΚΑΛΗ ΙΔΕΑ<br /><em>ΑΞΙΖΕΙ ΕΝΑ ΚΑΛΟ ΞΕΚΙΝΗΜΑ.</em></> : <>A GOOD IDEA<br /><em>DESERVES A GOOD START.</em></>}</h2><p>{isEl ? "Έχετε μια ιδέα για την επιχείρησή σας; Ας μιλήσουμε για το επόμενο βήμα." : "Have an idea for your business? Let’s talk about the next step."}</p></div>
          <div className="cd-contact-actions">
            <ContactForm isEl={isEl} />
            <a className="cd-contact-email" href="mailto:info@corfudigital.com">info@corfudigital.com</a>
            <a className="cd-contact-phone" href="tel:+306945474102">+30 694 547 4102</a>
          </div>
          <div className="cd-contact-coordinate">CORFU, GREECE <span>39° 37′ N · 19° 55′ E</span></div>
        </div>
      </section>
    </div>
  );
}
