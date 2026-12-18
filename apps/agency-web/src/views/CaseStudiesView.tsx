"use client";

import React from "react";
import { Badge, Button, ProjectMockupCard } from "@repo/ui";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";
import { Navbar } from "../components/Navbar";

export function CaseStudiesView() {
  const { lang } = useLanguage();
  const isEl = lang === "el";

  const allProjects = [
    {
      title: "Marcopolo Hotel",
      category: isEl ? "Boutique Ξενοδοχείο" : "Boutique Hotel Web",
      location: isEl ? "Γουβιά Κέρκυρας" : "Gouvia, Corfu",
      description: isEl 
        ? "Σύγχρονη, υψηλής απόδοσης web εμπειρία για το Marcopolo Hotel στην Κέρκυρα. Βελτιστοποιημένη για εντυπωσιακή οπτική παρουσίαση, ταχύτατη πλοήγηση από κινητά και απευθείας κρατήσεις δωματίων."
        : "Modern, high-performance responsive web experience for Marcopolo Hotel in Corfu. Optimized for visual storytelling, fast mobile discovery, and direct guest reservations.",
      metrics: isEl ? "Ιστοσελίδα ξενοδοχείου" : "Hotel website",
      link: "https://marcopolocorfu.com",
      imageUrl: "https://marcopolocorfu.com/hotel/photo_079.jpg",
      imageAlt: "Marcopolo Hotel Corfu Real Photo",
    },
    {
      title: "ion-boats | Corfu Boat Trips",
      category: isEl ? "Σκάφη & Θαλάσσιες Εκδρομές" : "Sea Excursions & Fleet",
      location: isEl ? "Μαρίνα Μπενιτσών & Κέρκυρα" : "Benitses Marina & Corfu",
      description: isEl
        ? "Custom σύστημα online κρατήσεων ιδιωτικών σκαφών, θαλάσσιων εκδρομών σε Παξούς-Αντίπαξους και ηλιοβασιλέματος με ζωντανή επιλογή πακέτων."
        : "Tailor-made online booking experience for private boat trips, sea tours, and boat rentals around Corfu and Paxos with instant tour discovery.",
      metrics: isEl ? "Online Κρατήσεις Εκδρομών" : "Live Excursion Booking",
      link: "https://ion-boats.com",
      imageUrl: "https://ion-boats.com/trips/ion-beach-aerial.jpg",
      imageAlt: "ion-boats Corfu Boat Trips Live Photo",
    },
    {
      title: "SeaMemories360",
      category: isEl ? "Θαλάσσιες Εμπειρίες & Υποβρύχιο Βίντεο" : "Sea Experiences & Underwater Video",
      location: isEl ? "Κέρκυρα, Ελλάδα" : "Corfu, Greece",
      description: isEl
        ? "Ιστοσελίδα για μοναδικές θαλάσσιες εμπειρίες στην Κέρκυρα, με υποβρύχια βίντεο, στιγμές snorkeling και ενοικίαση sea scooter."
        : "A website for unique sea experiences in Corfu, featuring underwater videos, snorkeling memories, and sea scooter rental.",
      metrics: isEl ? "Υποβρύχιο Βίντεο & Sea Scooter" : "Underwater Video & Sea Scooter",
      link: "https://www.seamemories360.com",
      imageUrl: "https://www.seamemories360.com/images/aqua-marina-bluedrive-rental.png",
      imageAlt: "SeaMemories360 underwater experiences in Corfu",
    },
    {
      title: "Corfu Transfers Platform",
      category: isEl ? "Logistics & Στόλος Μεταφορών" : "Transport Logistics",
      location: isEl ? "Αεροδρόμιο & Λιμάνι Κέρκυρας" : "Corfu Airport & Port",
      description: isEl
        ? "Αυτοματοποιημένο σύστημα κρατήσεων μεταφορών με δυναμική τιμολόγηση ζωνών, προγραμματισμό παραλαβών από αεροδρόμιο/λιμάνι και αυτόματες ειδοποιήσεις οδηγών."
        : "Automated transport booking system featuring dynamic route pricing, Corfu airport/port pick-up scheduling, and automated driver dispatch notifications.",
      metrics: isEl ? "Αυτοματοποιημένο Dispatch" : "Automated Dispatch",
      link: "https://corfutransfersapp.com",
      imageUrl: "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=80",
      imageAlt: "Corfu Airport Transfers Vehicle Fleet",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <Badge color="blue">{isEl ? "Πραγματικά Έργα Παραγωγής" : "Production Case Studies"}</Badge>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 mt-4 tracking-tight leading-tight">
            {isEl 
              ? "Ψηφιακές Εμπειρίες & Συστήματα Κρατήσεων στην Κέρκυρα" 
              : "High-Performance Digital Platforms in Corfu, Greece"}
          </h1>
          <p className="text-slate-600 text-lg sm:text-xl mt-6 max-w-2xl mx-auto leading-relaxed">
            {isEl
              ? "Δείτε ιστοσελίδες και συστήματα για ξενοδοχεία, βίλες, σκάφη και μεταφορές στην Κέρκυρα."
              : "Explore websites and booking systems we built for hotels, villa owners, boat trips and transfers in Corfu."}
          </p>
        </div>
      </section>

      <section className="py-16 max-w-6xl mx-auto px-4 sm:px-6 w-full">
        <div className="grid md:grid-cols-2 gap-8">
          {allProjects.map((project, idx) => (
            <ProjectMockupCard key={idx} {...project} />
          ))}
        </div>

        <section className="mt-16 rounded-2xl bg-white border border-slate-200 p-7 sm:p-10">
          <h2 className="text-2xl font-bold">{isEl ? "Παράδειγμα έργου: ion-boats" : "Project example: ion-boats"}</h2>
          <p className="mt-4 text-slate-700 leading-relaxed">{isEl ? "Η ion-boats παρουσιάζει ιδιωτικές εκδρομές με σκάφος στην Κέρκυρα. Το έργο περιλαμβάνει online παρουσίαση εκδρομών και επιλογή πακέτων, ώστε ο επισκέπτης να μπορεί να ανακαλύψει τις διαθέσιμες επιλογές και να προχωρήσει σε κράτηση." : "ion-boats presents private boat trips in Corfu. The project includes an online presentation of excursions and package selection, helping visitors explore their options and make a booking."}</p>
          <a href="https://ion-boats.com" className="inline-block mt-4 font-semibold text-blue-700 hover:underline">{isEl ? "Δείτε την ιστοσελίδα ion-boats →" : "Visit ion-boats →"}</a>
        </section>

        <Link className="mt-8 inline-block font-semibold text-blue-700 hover:underline" href={isEl ? "/el/κατασκευή-ιστοσελίδων-κέρκυρα" : "/en/website-development-corfu"}>
          {isEl ? "Πώς σχεδιάζουμε και κατασκευάζουμε ιστοσελίδες στην Κέρκυρα →" : "Explore our web development services in Corfu →"}
        </Link>
        <div className="mt-20 bg-slate-900 rounded-3xl p-8 sm:p-12 text-white text-center flex flex-col items-center">
          <Sparkles className="w-10 h-10 text-blue-400 mb-4" />
          <h2 className="text-3xl font-extrabold tracking-tight">
            {isEl ? "Θέλετε να κατασκευάσουμε το δικό σας ψηφιακό project;" : "Want to Build Your Custom Digital Platform?"}
          </h2>
          <p className="text-slate-400 text-sm sm:text-base max-w-xl mt-2 mb-8">
            {isEl
              ? "Είτε χρειάζεστε νέα ιστοσελίδα, e-shop, είτε μηχανή κρατήσεων χωρίς προμήθειες, επικοινωνήστε μαζί μας για να συζητήσουμε τις ανάγκες σας."
              : "Whether you need a new website, e-commerce store, or direct booking platform, contact us today to plan your project."}
          </p>
          <Link href={`/${lang}#contact`}>
            <Button size="lg" variant="primary">
              {isEl ? "Ζητήστε Προσφορά Έργου" : "Request a Project Proposal"}
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
