import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Send canonical and hreflang links in the initial HTML head.
  htmlLimitedBots: /.*/,
  transpilePackages: ["@repo/ui", "@repo/booking-core", "@repo/types"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "marcopolocorfu.com",
      },
      {
        protocol: "https",
        hostname: "ion-boats.com",
      },
      {
        protocol: "https",
        hostname: "aeolinavillas.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "www.corfudigital.com" }], destination: "https://corfudigital.com/:path*", permanent: true },
      { source: "/:lang(el|en)/favicon.ico", destination: "/favicon.ico", permanent: true },
      { source: "/el/kataskevi-istoselidon-kerkyra", destination: "/el/κατασκευή-ιστοσελίδων-κέρκυρα", permanent: true },
      { source: "/en/kataskevi-istoselidon-kerkyra", destination: "/en/website-development-corfu", permanent: true },
      { source: "/el/website-development-corfu", destination: "/el/κατασκευή-ιστοσελίδων-κέρκυρα", permanent: true },
      {
        source: "/services/:slug*",
        destination: "/el/services/:slug*",
        permanent: true,
      },
      {
        source: "/case-studies",
        destination: "/el/case-studies",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
