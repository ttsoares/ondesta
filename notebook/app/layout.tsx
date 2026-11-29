import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getDb } from "@/lib/mongodb";
import { pendingCount } from "@/lib/pending";
import "./globals.css";

// No next/font/google: the notebook runs without Internet inside the houses.
export const metadata: Metadata = {
  title: "OndEsta — caderno",
  description: "Catálogo local dos itens das casas",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection(); // live count on every request
  const pending = await pendingCount(await getDb());
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full bg-white font-sans text-zinc-900">
        <header className="flex items-baseline justify-between border-b border-zinc-300 px-6 py-3">
          <Link href="/" className="text-lg font-semibold">OndEsta</Link>
          {/* Req 4.2 */}
          <span className={pending ? "font-medium text-amber-800" : "text-zinc-600"}>
            {pending === 1 ? "1 alteração pendente" : `${pending} alterações pendentes`}
          </span>
        </header>
        <main className="mx-auto max-w-3xl p-6">{children}</main>
      </body>
    </html>
  );
}
