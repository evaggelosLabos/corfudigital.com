import type { Metadata } from "next";
import { PartnerPortalChat } from "@/components/PartnerPortalChat";

export const metadata: Metadata = {
  title: "Partner chat · Corfu Digital",
  robots: { index: false, follow: false },
};

export default async function PartnerPortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PartnerPortalChat token={token} />;
}
