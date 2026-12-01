import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-12 text-center">
      <h1 className="text-lg">Página não encontrada.</h1>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-cond text-lg underline underline-offset-4">Ver todos os itens</Link>
    </div>
  );
}
