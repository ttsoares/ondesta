import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "OndEsta",
  description: "Itens à venda nas casas",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="antialiased">
      <body className="min-h-screen bg-white font-sans text-zinc-900">
        <header className="border-b border-zinc-200">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
            <Link href="/" className="text-xl font-semibold">OndEsta</Link>
            {/* GET form: the query lands in the URL, so Back restores the results (Req 7.6) */}
            <form action="/busca" role="search" className="flex min-w-0 flex-1 gap-2">
              <label htmlFor="q" className="sr-only">Buscar itens</label>
              <input id="q" name="q" type="search" placeholder="Buscar itens…" className="min-w-0 flex-1 rounded border border-zinc-400 px-3 py-2" />
              <button className="rounded bg-zinc-900 px-4 py-2 text-white">Buscar</button>
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
