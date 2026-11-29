import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-12 text-center">
      <p className="text-lg">Página não encontrada.</p>
      <Link href="/" className="mt-4 inline-block underline">Voltar às casas</Link>
    </div>
  );
}
