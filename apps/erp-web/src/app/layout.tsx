import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Corfu Digital ERP",
  description: "One workspace for bookings, operations, hospitality, and finance.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
