import Link from "next/link";
import { notFound } from "next/navigation";
import { brl, loadAllItems, photoUrl } from "@/lib/catalog";

// Req 7.4: all photos, description, price as R$ 1.200, house name. No buy/contact button in v1 (Req 7.8).
export default async function ItemPage({ params }: PageProps<"/item/[id]">) {
  const { id } = await params;
  const found = (await loadAllItems()).find((x) => x.item.id === id);
  if (!found) notFound();
  const { item, house } = found;
  return (
    <article className="flex flex-col gap-6 md:flex-row">
      <div className="flex flex-col gap-3 md:w-3/5">
        {item.photos.map((f, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={photoUrl(f)} alt={`Foto ${i + 1} de ${item.description}`} className="w-full rounded" />
        ))}
      </div>
      <div className="md:w-2/5">
        <p className="text-3xl font-semibold">{brl.format(item.price)}</p>
        <h1 className="mt-2 text-xl">{item.description}</h1>
        <p className="mt-4 text-zinc-700">
          Casa: <Link href={`/?casa=${house.id}`} className="underline">{house.name}</Link>
        </p>
      </div>
    </article>
  );
}
