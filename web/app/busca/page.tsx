import { ItemGrid } from "@/components/ItemGrid";
import { loadAllItems } from "@/lib/catalog";
import { matches } from "@/lib/search";

export default async function SearchPage({ searchParams }: PageProps<"/busca">) {
  const q = (await searchParams).q;
  const query = typeof q === "string" ? q.trim() : "";
  const found = query ? (await loadAllItems()).filter((x) => matches(x.item.description, query)).map((x) => x.item) : [];
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">{query ? `Resultados para “${query}”` : "Buscar"}</h1>
      {query && found.length === 0 ? <p className="text-zinc-600">Nenhum item encontrado.</p> : <ItemGrid items={found} />}
    </>
  );
}
