"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { 
  Menu, X, Hotel, Home, Anchor, Cpu, Briefcase, Globe,
  ArrowRight, Phone, Mail, Sparkles, MessageSquare 
} from "lucide-react";
import { Button } from "@repo/ui";
import { useLanguage } from "../context/LanguageContext";
import { LanguageToggle } from "./LanguageToggle";

export interface NavbarProps {
  showBackToHome?: boolean;
}

export function Navbar({ showBackToHome = false }: NavbarProps) {
  const { lang, t } = useLanguage();
  const isEl = lang === "el";
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  // Close mobile menu whenever pathname changes
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  const navLinks = [
    {
      href: `/${lang}/${lang === "en" ? "website-development-corfu" : "κατασκευή-ιστοσελίδων-κέρκυρα"}`,
      label: isEl ? "Κατασκευή Ιστοσελίδων" : "Web Development",
      icon: <Globe className="w-4 h-4 text-blue-600" />,
      desc: isEl ? "Ιστοσελίδες για επιχειρήσεις στην Κέρκυρα" : "Websites for businesses in Corfu",
    },
    {
      href: `/${lang}/services/hotel-websites`,
      label: t.nav.hotels,
      icon: <Hotel className="w-4 h-4 text-blue-600" />,
      desc: isEl ? "Next.js 15 για boutique ξενοδοχεία" : "Fast Next.js websites for hotels",
    },
    {
      href: `/${lang}/services/villa-booking-engines`,
      label: t.nav.villas,
      icon: <Home className="w-4 h-4 text-indigo-600" />,
      desc: isEl ? "0% προμήθεια & 2-way iCal συγχρονισμός" : "Direct booking & 2-way iCal sync",
    },
    {
      href: `/${lang}/services/boat-tours-transfers`,
      label: t.nav.boats,
      icon: <Anchor className="w-4 h-4 text-sky-600" />,
      desc: isEl ? "Online κρατήσεις σκαφών & εκδρομών" : "Boat rentals & transfer booking",
    },
    {
      href: `/${lang}/services/digital-transformation`,
      label: t.nav.digitalTransformation,
      icon: <Cpu className="w-4 h-4 text-emerald-600" />,
      desc: isEl ? "AI Concierge & Business Automation" : "AI integrations & automation",
    },
    {
      href: `/${lang}/case-studies`,
      label: isEl ? "Έργα" : "Portfolio",
      icon: <Briefcase className="w-4 h-4 text-blue-600" />,
      desc: isEl ? "Δείτε επιλεγμένα έργα μας" : "Explore our selected work",
    },
    {
      href: `/${lang}/blog`,
      label: "Blog",
      icon: <MessageSquare className="w-4 h-4 text-blue-600" />,
      desc: isEl ? "Άρθρα και πρακτικοί οδηγοί" : "Articles and practical guides",
    },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white/95 border-b border-slate-200">
      <div className="max-w-6xl 2xl:max-w-[90rem] mx-auto px-3 sm:px-6 h-20 flex items-center justify-between gap-2">
        {/* Logo */}
        <Link href={`/${lang}`} className="flex min-w-0 flex-col group">
          <span className="relative block h-10 w-[150px] min-[380px]:w-[170px] sm:h-12 sm:w-[244px] overflow-hidden" aria-label="Corfu Digital">
            <Image
              src="/corfu-digital-logo.png"
              alt="Corfu Digital"
              width={2056}
              height={765}
              priority
              className="absolute left-0 top-[-13px] sm:top-[-22px] h-auto w-[150px] min-[380px]:w-[170px] sm:w-[244px] max-w-none"
              sizes="244px"
            />
          </span>
          <span className="hidden sm:block text-[10px] text-slate-700 tracking-wider uppercase font-semibold">
            {isEl ? "Κατασκευή Ιστοσελίδων & Booking Tech" : t.nav.tagline}
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden 2xl:flex items-center gap-4 text-sm font-semibold text-slate-700">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`hover:text-blue-600 transition py-1 ${
                pathname === link.href ? "text-blue-600 font-bold" : ""
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right Desktop Controls & Mobile Hamburger Trigger */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          <Link href="/erp" className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 transition hover:border-blue-300 hover:bg-blue-100 sm:px-4 sm:text-sm">
            {isEl ? "ERP επιχειρήσεων" : "Business ERP"}<ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <LanguageToggle />

          <a href={`/${lang}#contact`} className="hidden sm:inline-block">
            <Button size="sm" variant="primary">
              {t.nav.requestProposal}
            </Button>
          </a>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="2xl:hidden p-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            aria-label={isOpen ? (isEl ? "Κλείσιμο μενού" : "Close menu") : (isEl ? "Άνοιγμα μενού" : "Open menu")}
            aria-controls="mobile-navigation"
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer / Slide-Down Menu */}
      {isOpen && (
        <div id="mobile-navigation" className="2xl:hidden fixed inset-x-0 top-20 bottom-0 bg-slate-950/40 z-40 animate-fade-in" onClick={() => setIsOpen(false)}>
          <div className="bg-white border-b border-slate-200 shadow-2xl max-h-[calc(100dvh-5rem)] overflow-y-auto p-4 sm:p-6 space-y-6" onClick={(event) => event.stopPropagation()}>
            {/* Navigation links with icons */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 px-3 pb-1">
                {isEl ? "Υπηρεσίες & Έργα" : "Services & Case Studies"}
              </div>
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-start gap-3 p-3 rounded-xl transition ${
                    pathname === link.href
                      ? "bg-blue-50/80 text-blue-700 border border-blue-200"
                      : "hover:bg-slate-50 text-slate-800"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-slate-100 shrink-0 mt-0.5">
                    {link.icon}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {link.label}
                    </div>
                    <div className="text-xs text-slate-700 font-normal">
                      {link.desc}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Mobile Actions & Call To Action */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <Link href="/erp" onClick={() => setIsOpen(false)} className="w-full flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800">
                {isEl ? "Άνοιγμα ERP επιχειρήσεων" : "Open Business ERP"}<ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/${lang}#contact`}
                onClick={() => setIsOpen(false)}
                className="w-full block"
              >
                <Button size="lg" variant="primary" className="w-full justify-center">
                  {t.nav.requestProposal}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              
              <div className="text-center pt-2">
                <a
                  href="tel:+306945474102"
                  className="text-xs text-slate-700 hover:text-blue-600 inline-flex items-center gap-1.5 font-medium"
                >
                  <Phone className="w-3.5 h-3.5 text-blue-600" />
                  {isEl ? "Τηλέφωνο Επικοινωνίας Κέρκυρας" : "Direct Corfu Phone Line"}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
