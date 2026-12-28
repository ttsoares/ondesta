import type { Metadata } from "next";
import { Barlow_Condensed, Libre_Caslon_Text } from "next/font/google";
import Link from "next/link";
import Script from "next/script";
import { Suspense } from "react";
import { Hero } from "@/components/Hero";
import { SearchBox } from "@/components/SearchBox";
import { ThemeToggle } from "@/components/ThemeToggle";
import "./globals.css";

// self-hosted at build time by next/font: the browser never calls Google
const caslon = Libre_Caslon_Text({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-caslon" });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-barlow" });

export const metadata: Metadata = {
  title: "OndÈstá?",
  description: "Itens usados à venda, casa por casa",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${caslon.variable} ${barlow.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* before first paint, so a dark page never flashes light (ThemeToggle has the same rule for client re-renders) */}
        <Script id="tema" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem("tema");document.documentElement.classList.add(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light")}catch(e){}`}
        </Script>
      </head>
      <body className="flex min-h-screen flex-col bg-parede font-serif text-tinta">
        <Suspense>
          <Hero />
        </Suspense>
        <header className="flex flex-wrap items-center gap-x-8 gap-y-3 px-6 pt-6 pb-4 md:px-10 md:pt-8">
          <Link href="/" className="inline-flex min-h-11 items-center font-serif text-3xl font-bold tracking-tight">
            <span className="inline-block animate-[logo-pulse_2.4s_ease-in-out_infinite] motion-reduce:animate-none">OndÈstá?</span>
          </Link>
          <Suspense>
            <SearchBox />
          </Suspense>
          <ThemeToggle />
        </header>
        <main className="flex-1 px-6 pb-16 md:px-10">{children}</main>
        {/* the slideshow's fixed bottom bar would cover the footer: leave room for it */}
        <footer className="border-t border-linha px-6 py-6 font-cond text-lg text-grafite md:px-10 [main:has(nav.fixed)~&]:pb-24">
          <address className="flex flex-wrap items-center gap-x-8 gap-y-1 not-italic">
            <a href="/mapa" target="_blank" className="py-2 underline-offset-4 hover:underline">
              R. Kraemer-Eck, 2720 - Picada São Jacob, <span className="whitespace-nowrap">Sapiranga - RS, 93815-016</span>
            </a>
            <a href="https://wa.me/5551995948915" target="_blank" rel="noopener noreferrer" className="py-2 underline-offset-4 hover:underline">
              WhatsApp: Mariese Kirsch, <span className="whitespace-nowrap">+55 51 99594-8915</span>
            </a>
            <a href="https://www.instagram.com/criatorio_kirsch/" target="_blank" rel="noopener noreferrer" className="py-2 underline-offset-4 hover:underline">
              Instagram: @criatorio_kirsch
            </a>
          </address>
        </footer>
      </body>
    </html>
  );
}
