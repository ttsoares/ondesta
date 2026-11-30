import { notFound } from "next/navigation";
import { ItemGrid } from "@/components/ItemGrid";
import { loadHouse } from "@/lib/catalog";

export default async function HousePage({ params }: PageProps<"/casa/[id]">) {
  const file = await loadHouse((await params).id);
  if (!file || file.items.length === 0) notFound(); // a house whose items were all removed is published with items: []
  return (
    <>
      <h1 className="text-2xl font-semibold">{file.house.name}</h1>
      {file.house.description && <p className="mt-1 text-zinc-700">{file.house.description}</p>}
      <div className="mt-6"><ItemGrid items={file.items} /></div>
    </>
  );
}
