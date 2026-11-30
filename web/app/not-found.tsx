import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-12 text-center">
      <p className="text-lg">Página não encontrada.</p>
      <Link href="/" className="mt-4 inline-block font-cond text-lg underline underline-offset-4">Ver todos os itens</Link>
    </div>
  );
}
