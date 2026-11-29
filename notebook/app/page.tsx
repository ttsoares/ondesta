import Link from "next/link";
import { connection } from "next/server";
import { getDb, PT_CI } from "@/lib/mongodb";
import type { House, Item } from "@/lib/types";
import { CreateHouseForm } from "./HouseForms";

const plural = (n: number) => (n === 1 ? "1 item" : `${n} itens`);

export default async function Home() {
  await connection(); // always read MongoDB at request time, never at build
  const db = await getDb();
  const [houses, counts] = await Promise.all([
    db.collection<House>("houses").find().collation(PT_CI).sort({ name: 1 }).toArray(),
    db.collection<Item>("items").aggregate<{ _id: unknown; n: number }>([
      { $match: { status: { $ne: "removed" } } },
      { $group: { _id: "$houseId", n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const itemCount = new Map(counts.map((c) => [String(c._id), c.n]));

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="mb-3 text-2xl font-semibold">Casas</h1>
        {houses.length === 0 ? (
          <p className="text-zinc-600">Nenhuma casa cadastrada.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 border-y border-zinc-200">
            {houses.map((h) => (
              <li key={h._id.toString()}>
                <Link href={`/houses/${h._id}`} className="block py-3 hover:bg-zinc-50">
                  <span className="font-medium">{h.name}</span>{" "}
                  <span className="text-sm text-zinc-600">({plural(itemCount.get(String(h._id)) ?? 0)})</span>
                  {h.description && <span className="block truncate text-sm text-zinc-600">{h.description}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Nova casa</h2>
        <CreateHouseForm />
      </section>
    </div>
  );
}
