import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Motion from "@/components/Motion";
import { EventPopup } from "@/components/events";
import { allEvents, builtAt } from "@/lib/events";
import { site } from "@/content/site";
import { homeTitle, titleTemplate, openGraph, twitter } from "@/lib/seo";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const display = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["500", "600"],
});

// Defaults for every page. Each page sets its own title, description and canonical URL
// with pageMetadata() (src/lib/seo.ts). The canonical URL is deliberately not set here:
// a page that inherited it would tell search engines it is a copy of the home page.
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  applicationName: site.name,
  title: {
    default: homeTitle,
    template: titleTemplate,
  },
  description: site.description,
  // Square icons in the sizes search results and phones ask for (the logo itself is 1250px)
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
  openGraph,
  twitter,
  robots: { index: true, follow: true, "max-image-preview": "large" },
  ...(site.googleVerification && { verification: { google: site.googleVerification } }),
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0f" },
  ],
};

// Events that had not ended when the site was built: the pop-up picks the next one in the browser.
const comingUp = allEvents
  .filter((e) => (e.endAt ?? e.startAt) >= builtAt)
  .map((e) => ({ ...e, description: null, coverUrl: null }));

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-scroll-behavior lets Next.js jump (not glide) to the top of a new page despite smooth scrolling.
    // The inline script sets data-theme before the first paint, so <html> differs from the server HTML.
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${sans.variable} ${display.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only z-[60] bg-sail-fill px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <Motion />
        <EventPopup events={comingUp} />
      </body>
    </html>
  );
}
