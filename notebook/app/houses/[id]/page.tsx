import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { PENDING_ITEM } from "@/lib/pending";
import type { House, Item } from "@/lib/types";
import { EditDescriptionForm } from "../../HouseForms";
import { ItemRow } from "./ItemRow";

export default async function HousePage({ params }: PageProps<"/houses/[id]">) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const db = await getDb();
  const _id = new ObjectId(id);
  const house = await db.collection<House>("houses").findOne({ _id });
  if (!house) notFound();

  // Req 4.1/4.7: newest first, removed items hidden
  const items = db.collection<Item>("items");
  const visible = { houseId: _id, status: { $ne: "removed" as const } };
  const [list, pendingIds] = await Promise.all([
    items.find(visible).sort({ createdAt: -1 }).toArray(),
    items.distinct("_id", { $and: [visible, PENDING_ITEM] }),
  ]);
  const pending = new Set(pendingIds.map(String));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/" className="text-sm underline">← Casas</Link>
      <h1 className="text-2xl font-semibold">{house.name}</h1>
      <EditDescriptionForm id={id} description={house.description} />

      <section>
        <h2 className="mb-2 text-xl font-semibold">Itens ({list.length})</h2>
        {list.length === 0 ? (
          <p className="text-zinc-600">Nenhum item. Os itens são cadastrados pelo celular.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {list.map((it) => (
              <ItemRow
                key={it._id.toString()}
                item={{ id: it._id.toString(), description: it.description, price: it.price, status: it.status, photos: it.photos, pending: pending.has(String(it._id)), category: it.category ?? null, categoryBy: it.categoryBy ?? null }}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
