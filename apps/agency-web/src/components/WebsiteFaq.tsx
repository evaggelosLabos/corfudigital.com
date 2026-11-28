"use client";

import { useLanguage } from "../context/LanguageContext";

const faqItems = {
  el: [
    {
      question: "Γιατί να επιλέξω custom ιστοσελίδα αντί για WordPress;",
      answer: "Δεν είναι πάντα καλύτερη η μία επιλογή από την άλλη. Το WordPress μπορεί να καλύψει οικονομικά μια απλή ιστοσελίδα και να διευκολύνει την ενημέρωση περιεχομένου. Η custom κατασκευή έχει νόημα όταν χρειάζεστε ιδιαίτερο σχεδιασμό, ειδικές λειτουργίες ή διασυνδέσεις και μεγαλύτερο έλεγχο στην εμπειρία και την τεχνική υλοποίηση. Συνήθως απαιτεί μεγαλύτερη αρχική επένδυση και τεχνική υποστήριξη. Επιλέγουμε λύση με βάση τις ανάγκες και τον προϋπολογισμό σας.",
    },
    {
      question: "Χρειάζεται πραγματικά η επιχείρησή μου ιστοσελίδα σήμερα;",
      answer: "Εξαρτάται από το πώς βρίσκουν και επιλέγουν οι πελάτες σας τις υπηρεσίες σας. Τα social media και οι πλατφόρμες προβολής είναι χρήσιμα κανάλια, ενώ η δική σας ιστοσελίδα συγκεντρώνει σε ένα μέρος τις υπηρεσίες, τις πληροφορίες, το portfolio και τους τρόπους επικοινωνίας σας. Μπορεί να βοηθήσει τον πελάτη να σας αξιολογήσει και να επικοινωνήσει απευθείας, αλλά από μόνη της δεν εγγυάται επισκεψιμότητα ή υψηλή θέση στη Google.",
    },
    {
      question: "Αφού η τεχνητή νοημοσύνη μπορεί να φτιάξει ιστοσελίδες, γιατί να απευθυνθώ σε επαγγελματία;",
      answer: "Τα εργαλεία AI μπορούν να βοηθήσουν στη δημιουργία κειμένου, σχεδίων και κώδικα. Η επαγγελματική συνεργασία προσθέτει ανάλυση των αναγκών σας, επιλογή της κατάλληλης λύσης, έλεγχο σε πραγματικές συσκευές, προσβασιμότητα, ασφάλεια, SEO και σωστή σύνδεση με κρατήσεις ή άλλα συστήματα. Επίσης, κάποιος αναλαμβάνει την επίλυση προβλημάτων και τη συντήρηση μετά τη δημοσίευση. Το AI μπορεί να είναι μέρος της διαδικασίας, όχι υποκατάστατο της ευθύνης για το τελικό αποτέλεσμα.",
    },
    {
      question: "Αν το διαμέρισμά μου βρίσκεται ήδη στο Booking.com, γιατί να φτιάξω δική του ιστοσελίδα;",
      answer: "Το Booking.com μπορεί να σας φέρνει επισκέπτες που αναζητούν κατάλυμα. Η δική σας ιστοσελίδα λειτουργεί συμπληρωματικά: παρουσιάζει πληρέστερα το κατάλυμα και την περιοχή, απαντά σε ερωτήσεις και δίνει έναν άμεσο τρόπο επικοινωνίας σε επισκέπτες που σας βρίσκουν από άλλα κανάλια ή επιστρέφουν. Για απευθείας κρατήσεις χρειάζονται κατάλληλη μηχανή κρατήσεων, ενημερωμένη διαθεσιμότητα και τρόποι να προσελκύσετε επισκέπτες. Η ιστοσελίδα δεν αντικαθιστά αυτόματα το Booking.com ούτε εγγυάται κρατήσεις.",
    },
    {
      question: "Τι επηρεάζει το κόστος μιας νέας ιστοσελίδας;",
      answer: "Η προσφορά εξαρτάται από τις σελίδες, τις γλώσσες και τις λειτουργίες που χρειάζεστε. Ένα site με φόρμα επικοινωνίας έχει διαφορετικές απαιτήσεις από ένα σύστημα που εμφανίζει διαθεσιμότητα και δέχεται κρατήσεις. Στην πρώτη συζήτηση ξεχωρίζουμε τι χρειάζεται για την έναρξη και τι μπορεί να προστεθεί αργότερα.",
    },
    {
      question: "Πότε θα είναι έτοιμη η ιστοσελίδα μου;",
      answer: "Ο χρόνος εξαρτάται από την έκταση του έργου, το διαθέσιμο υλικό και τυχόν συνδέσεις με άλλα συστήματα. Συμφωνούμε ένα χρονοδιάγραμμα όταν ξέρουμε τι θα παραδώσουμε και πότε θα έχουμε τα κείμενα, τις φωτογραφίες και τις εγκρίσεις σας.",
    },
    {
      question: "Τι χρειάζεται να ετοιμάσω για την πρώτη συζήτηση;",
      answer: "Αρκούν μια σύντομη περιγραφή της επιχείρησής σας και ο στόχος σας, όπως περισσότερες απευθείας κρατήσεις ή πιο σαφή αιτήματα από πελάτες. Αν έχετε ήδη ιστοσελίδα, λογότυπο, φωτογραφίες ή κείμενα, στείλτε μας ό,τι είναι διαθέσιμο.",
    },
    {
      question: "Τι γίνεται αν δεν έχω αρκετές φωτογραφίες;",
      answer: "Ξεκινάμε από το υλικό που έχετε και εντοπίζουμε τις λήψεις που λείπουν. Για ένα κατάλυμα, προτεραιότητα έχουν οι πραγματικές φωτογραφίες των δωματίων, των κοινόχρηστων χώρων και της πρόσβασης. Μπορούμε να οργανώσουμε τον σχεδιασμό ώστε να προστεθούν οι υπόλοιπες φωτογραφίες όταν είναι έτοιμες.",
    },
    {
      question: "Πώς θα λειτουργεί η ιστοσελίδα στο κινητό;",
      answer: "Σχεδιάζουμε για διαφορετικά μεγέθη οθόνης και ελέγχουμε βασικές ενέργειες, όπως το άνοιγμα του μενού, τη συμπλήρωση μιας φόρμας και την επιλογή ημερομηνιών. Στόχος είναι ο επισκέπτης να μπορεί να ολοκληρώσει την ενέργειά του εύκολα από το κινητό.",
    },
    {
      question: "Μπορεί η ιστοσελίδα να έχει ελληνικά και αγγλικά;",
      answer: "Ναι. Οργανώνουμε τις σελίδες ανά γλώσσα και προβλέπουμε εύκολη εναλλαγή. Πριν ξεκινήσουμε, αποφασίζουμε ποιες σελίδες χρειάζονται μετάφραση και ποιος θα ετοιμάσει και θα εγκρίνει τα κείμενα.",
    },
    {
      question: "Τι κάνετε για να βρίσκουν οι πελάτες την ιστοσελίδα μου στη Google;",
      answer: "Φροντίζουμε για σαφείς τίτλους, καθαρή δομή σελίδων και γρήγορη φόρτωση. Για μια τοπική επιχείρηση έχει επίσης σημασία να αναφέρονται καθαρά οι υπηρεσίες και οι περιοχές που εξυπηρετεί. Η κατάταξη εξαρτάται και από το περιεχόμενο, τον ανταγωνισμό και τη ζήτηση.",
    },
    {
      question: "Μπορείτε να ανανεώσετε την ιστοσελίδα που έχω ήδη;",
      answer: "Πρώτα εξετάζουμε την πλατφόρμα, την πρόσβαση και τις αλλαγές που χρειάζεστε. Έτσι μπορούμε να προτείνουμε στοχευμένες βελτιώσεις ή ανακατασκευή. Αν αλλάξουν δημόσιες διευθύνσεις σελίδων, προγραμματίζουμε ανακατευθύνσεις για τους σημαντικούς συνδέσμους.",
    },
    {
      question: "Μπορώ να κρατήσω το domain και το email της επιχείρησής μου;",
      answer: "Συνήθως ναι. Ελέγχουμε ποιος διαχειρίζεται το domain και πώς είναι συνδεδεμένο το email. Προγραμματίζουμε τη μετάβαση της ιστοσελίδας με βάση αυτές τις ρυθμίσεις, ώστε να περιορίσουμε τον κίνδυνο διακοπής στην αλληλογραφία.",
    },
    {
      question: "Πώς οργανώνουμε τη φιλοξενία και την υποστήριξη μετά τη δημοσίευση;",
      answer: "Πριν από τη δημοσίευση ξεκαθαρίζουμε πού θα φιλοξενείται η ιστοσελίδα και ποιος θα αναλαμβάνει ενημερώσεις, αντίγραφα ασφαλείας και τεχνικά ζητήματα. Αν χρειάζεστε συνεχή υποστήριξη, συμφωνούμε ποιες εργασίες θα καλύπτει.",
    },
    {
      question: "Θα μπορώ να αλλάζω μόνος μου κείμενα, φωτογραφίες ή τιμές;",
      answer: "Μπορούμε να προβλέψουμε ένα περιβάλλον διαχείρισης για όσα αλλάζετε συχνά. Συμφωνούμε από την αρχή ποια πεδία θα επεξεργάζεστε, ώστε μια καθημερινή ενημέρωση να γίνεται χωρίς αλλαγές στον κώδικα.",
    },
    {
      question: "Μπορεί η ιστοσελίδα να συνδεθεί με το σύστημα κρατήσεων που χρησιμοποιώ;",
      answer: "Εξαρτάται από το σύστημα. Μπορούμε να εξετάσουμε έναν σύνδεσμο κράτησης, ενσωμάτωση στη σελίδα ή διασύνδεση για τιμές και διαθεσιμότητα, ανάλογα με το τι υποστηρίζει ο πάροχός σας.",
    },
    {
      question: "Μπορώ να δέχομαι αιτήματα για εκδρομές ή μεταφορές από την ιστοσελίδα μου;",
      answer: "Μπορούμε να σχεδιάσουμε μια φόρμα που συγκεντρώνει τα στοιχεία που χρειάζεστε, όπως ημερομηνία, αριθμό ατόμων και σημείο παραλαβής. Αν οι πελάτες πρέπει να βλέπουν διαθέσιμες ώρες ή να λαμβάνουν άμεση επιβεβαίωση, εξετάζουμε τι χρειάζεται για να προστεθεί αυτή η λειτουργία.",
    },
  ],
  en: [
    {
      question: "Why choose a custom website instead of WordPress?",
      answer: "Neither option is always better. WordPress can be a cost-effective fit for a straightforward site and makes content updates accessible. A custom build makes sense when you need a distinctive design, tailored features or integrations, and more control over the experience and implementation. It usually requires a larger initial investment and technical support. The right choice depends on your needs and budget.",
    },
    {
      question: "Does my business really need a website today?",
      answer: "It depends on how your customers discover and evaluate your services. Social media and listing platforms are useful channels, while your own website brings your services, information, portfolio, and contact options together in one place. It can help customers assess your business and contact you directly, but a website alone does not guarantee traffic or a high Google ranking.",
    },
    {
      question: "If AI can build websites, why hire a professional?",
      answer: "AI tools can help create copy, designs, and code. A professional adds discovery, solution planning, checks on real devices, accessibility, security, SEO, and reliable connections to booking or business systems. They can also take responsibility for troubleshooting and maintenance after launch. AI can be part of the process, but it does not replace accountability for the finished result.",
    },
    {
      question: "My apartment is already on Booking.com. Why build its own website?",
      answer: "Booking.com can bring guests who are searching for accommodation. Your own website complements it by presenting the property and area in more detail, answering questions, and giving guests a direct way to contact you if they find you through another channel or return later. Direct bookings also require a suitable booking engine, up-to-date availability, and ways to attract visitors. A website does not automatically replace Booking.com or guarantee bookings.",
    },
    {
      question: "What determines the cost of a new website?",
      answer: "The quote depends on the pages, languages, and features you need. A site with a contact form is a different project from one that displays live availability and takes bookings. In the first conversation, we work out what you need at launch and what can wait.",
    },
    {
      question: "When will my website be ready?",
      answer: "Timing depends on the size of the project, the content you have ready, and any integrations. We agree on a schedule once we know what we are building and when to expect your copy, photos, and feedback.",
    },
    {
      question: "What should I bring to the first conversation?",
      answer: "Start with a short description of your business and a goal, such as more direct bookings or clearer customer enquiries. If you already have a website, logo, photos, or copy, share whatever is ready.",
    },
    {
      question: "What if I don’t have enough photos?",
      answer: "We review what you have and identify the images that are missing. For a property, start with real photos of the rooms, shared spaces, and entrance. We can plan the layout so the remaining photos can be added when ready.",
    },
    {
      question: "How will the site work on a phone?",
      answer: "We design for different screen sizes and check common tasks such as opening the menu, filling in a form, and choosing dates. Visitors should be able to complete those tasks easily from a phone.",
    },
    {
      question: "Can my site be in Greek and English?",
      answer: "Yes. We organise the pages by language and make switching easy. Before we start, we agree which pages need translations and who will prepare and approve the copy.",
    },
    {
      question: "How do you help customers find my website on Google?",
      answer: "We use clear page titles, a logical site structure, and fast loading pages. For a local business, it also helps to state which services you offer and where. Search rankings also depend on content, competition, and demand.",
    },
    {
      question: "Can you update my existing website?",
      answer: "We first review the platform, access, and changes you need. That helps us recommend targeted improvements or a rebuild. If public page URLs change, we plan redirects for the links that matter.",
    },
    {
      question: "Can I keep my domain and business email?",
      answer: "Usually, yes. We check who manages your domain and how your email is connected. We plan the website switch around that setup to reduce the risk of interrupting your mail.",
    },
    {
      question: "How do hosting and support work after launch?",
      answer: "Before launch, we agree where the website will be hosted and who will handle updates, backups, and technical issues. If you need ongoing support, we agree which tasks it will cover.",
    },
    {
      question: "Will I be able to change copy, photos, or prices myself?",
      answer: "We can provide editing tools for the content you update frequently. We agree which fields you need to manage up front so routine changes can be made without editing code.",
    },
    {
      question: "Can the site connect to my existing booking system?",
      answer: "It depends on the system. A booking link, an embedded form, or an integration for rates and availability may be suitable, depending on what your provider supports.",
    },
    {
      question: "Can I take tour or transfer enquiries through my website?",
      answer: "We can design a form that collects the details you need, such as date, group size, and pickup point. If customers need available times or instant confirmation, we work out what is needed to add that feature.",
    },
  ],
};

export function WebsiteFaq() {
  const { lang } = useLanguage();
  const isEl = lang === "el";
  const items = faqItems[lang];
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return (
    <section id="faq" className="scroll-mt-24 border-b border-slate-200 py-16 sm:py-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-8">
          <p className="text-sm font-bold uppercase tracking-wider text-blue-700">{isEl ? "Συχνές ερωτήσεις" : "Frequently asked questions"}</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold">{isEl ? "Πριν ξεκινήσουμε την ιστοσελίδα σας" : "Before we build your website"}</h2>
        </div>
        <div className="space-y-3">
          {items.map(({ question, answer }) => (
            <details key={question} className="group rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 open:bg-white open:shadow-sm">
              <summary className="cursor-pointer list-none pr-8 text-lg font-semibold text-slate-900 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
                <span>{question}</span>
                <span aria-hidden="true" className="float-right text-blue-700 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-3xl leading-relaxed text-slate-600">{answer}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
    </section>
  );
}
