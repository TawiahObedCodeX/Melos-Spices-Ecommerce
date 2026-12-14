import type { Metadata, Viewport } from "next";
import { DM_Sans, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-sans",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-playfair",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Melo's Spices — A World of Flavour",
    template: "%s | Melo's Spices",
  },
  description:
    "Authentic African spices, single-origin whole spices and small-batch blends, milled fresh in Accra and delivered across Ghana. Bring your kitchen to life.",
  keywords: [
    "spices Ghana",
    "buy spices Accra",
    "African spices",
    "jollof spice",
    "suya spice",
    "berbere",
    "Ceylon cinnamon",
    "Tellicherry pepper",
    "Melo's Spices",
  ],
  openGraph: {
    type: "website",
    locale: "en_GH",
    siteName: "Melo's Spices",
    title: "Melo's Spices — A World of Flavour",
    description:
      "Authentic African spices, single-origin whole spices and small-batch blends, milled fresh in Accra.",
    images: [{ url: "/images/hero-spices.jpg", width: 1200, height: 630, alt: "Melo's Spices — a world of flavour" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Melo's Spices — A World of Flavour",
    description: "Authentic African spices and small-batch blends, milled fresh in Accra.",
    images: ["/images/hero-spices.jpg"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#A92525",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${playfair.variable}`}>
      <body className="flex min-h-screen flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-cream"
        >
          Skip to content
        </a>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#FFFBF3",
              border: "1px solid #E8D3B4",
              color: "#302019",
              borderRadius: "14px",
              fontFamily: "var(--font-dm-sans), system-ui, sans-serif",
            },
          }}
        />
      </body>
    </html>
  );
}
