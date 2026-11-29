import Link from "next/link";
import { loadHouses, photoUrl } from "@/lib/catalog";

// Req 7.2: houses with name, description, item count and one photo
export default async function Home() {
  const houses = await loadHouses();
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Casas</h1>
      {houses.length === 0 ? (
        <p className="text-zinc-600">Nenhum item publicado ainda.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {houses.map((h) => (
            <li key={h.id}>
              <Link href={`/casa/${h.id}`} className="group block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(h.coverPhoto)} alt="" loading="lazy" className="aspect-[4/3] w-full rounded object-cover group-hover:opacity-90" />
                <h2 className="mt-2 text-lg font-semibold">{h.name}</h2>
                <p className="text-sm text-zinc-600">{h.itemCount === 1 ? "1 item" : `${h.itemCount} itens`}</p>
                {h.description && <p className="line-clamp-2 text-sm text-zinc-700">{h.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
