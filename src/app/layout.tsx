import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Manrope } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});

const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-serif",
  weight: "400",
  style: ["normal", "italic"],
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
    "berber",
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
    images: [
      {
        url: "/images/melos/african-calabash.png",
        width: 1200,
        height: 630,
        alt: "Melo's Spices — a world of flavour",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Melo's Spices — A World of Flavour",
    description: "Authentic African spices and small-batch blends, milled fresh in Accra.",
    images: ["/images/melos/african-calabash.png"],
  },
  icons: {
    icon: [{ url: "/icon.png", type: "image/png" }],
    shortcut: ["/icon.png"],
    apple: [{ url: "/images/melos/african-calabash.png" }],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#B94A32",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${dmSerif.variable}`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans" suppressHydrationWarning>
        <a
          href="#main"
          className="focus:bg-primary focus:shadow-soft sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100 focus:rounded-full focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#FFFFFF",
              border: "1px solid #E9E3D8",
              color: "#292820",
              borderRadius: "14px",
              fontFamily: "var(--font-manrope), system-ui, sans-serif",
            },
          }}
        />
      </body>
    </html>
  );
}
