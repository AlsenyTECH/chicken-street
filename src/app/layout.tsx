import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Syne } from "next/font/google";
import "./globals.css";
import { StreetChickenProvider } from "@/lib/store";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["700", "800"],
});

export const metadata: Metadata = {
  title: "Chicken Street Dakar — Naan & Fried Chicken",
  description:
    "La Street C'est Chic. Naans garnis, poulet frit croustillant, tenders et buckets à Dakar. Sur place, à emporter ou en livraison.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${jakarta.variable} ${syne.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#111111] text-[#FAFAFA] selection:bg-[#FACC15] selection:text-black">
        <StreetChickenProvider>{children}</StreetChickenProvider>
      </body>
    </html>
  );
}
