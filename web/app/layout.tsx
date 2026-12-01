import type { Metadata } from "next";
import { Barlow_Condensed, Libre_Caslon_Text } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { SearchBox } from "@/components/SearchBox";
import "./globals.css";

// self-hosted at build time by next/font: the browser never calls Google
const caslon = Libre_Caslon_Text({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-caslon" });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-barlow" });

export const metadata: Metadata = {
  title: "OndEsta",
  description: "Itens usados à venda, casa por casa",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${caslon.variable} ${barlow.variable} antialiased`}>
      <body className="min-h-screen bg-parede font-serif text-tinta">
        <header className="flex flex-wrap items-center gap-x-8 gap-y-3 px-6 pt-6 pb-4 md:px-10 md:pt-8">
          <Link href="/" className="inline-flex min-h-11 items-center font-serif text-3xl font-bold tracking-tight">OndEsta</Link>
          <Suspense>
            <SearchBox />
          </Suspense>
        </header>
        <main className="px-6 pb-16 md:px-10">{children}</main>
      </body>
    </html>
  );
}
