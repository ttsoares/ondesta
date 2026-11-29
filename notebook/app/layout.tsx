import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

// No next/font/google: the notebook runs without Internet inside the houses.
export const metadata: Metadata = {
  title: "OndEsta — caderno",
  description: "Catálogo local dos itens das casas",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full bg-white font-sans text-zinc-900">
        <header className="border-b border-zinc-300 px-6 py-3">
          <Link href="/" className="text-lg font-semibold">OndEsta</Link>
        </header>
        <main className="mx-auto max-w-3xl p-6">{children}</main>
      </body>
    </html>
  );
}
