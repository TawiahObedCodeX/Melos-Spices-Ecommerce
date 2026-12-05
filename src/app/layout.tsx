import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-playfair",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Melo's Spices — Premium botanical spice market",
    template: "%s | Melo's Spices",
  },
  description:
    "Single-origin spices, small-batch blends and considered gift sets, freshly milled in Accra and delivered across Ghana.",
  keywords: [
    "spices Ghana",
    "buy spices Accra",
    "jollof spice",
    "suya spice",
    "Ceylon cinnamon",
    "Tellicherry pepper",
    "Melo's Spices",
  ],
  openGraph: {
    type: "website",
    locale: "en_GH",
    siteName: "Melo's Spices",
    title: "Melo's Spices — Premium botanical spice market",
    description:
      "Single-origin spices, small-batch blends and considered gift sets, freshly milled in Accra.",
    images: [{ url: "/images/hero-spices.jpg", width: 1200, height: 630, alt: "Melo's Spices spice market" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Melo's Spices — Premium botanical spice market",
    description: "Single-origin spices, small-batch blends and considered gift sets, milled in Accra.",
    images: ["/images/hero-spices.jpg"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#244B3C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-forest focus:px-4 focus:py-2 focus:text-cream"
        >
          Skip to content
        </a>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#FCFBFC",
              border: "1px solid #D9DED8",
              color: "#2F3A33",
              borderRadius: "14px",
            },
          }}
        />
      </body>
    </html>
  );
}
