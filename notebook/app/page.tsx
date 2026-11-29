import Link from "next/link";
import { connection } from "next/server";
import { getDb, PT_CI } from "@/lib/mongodb";
import type { House } from "@/lib/types";
import { CreateHouseForm } from "./HouseForms";

export default async function Home() {
  await connection(); // always read MongoDB at request time, never at build
  const db = await getDb();
  const houses = await db.collection<House>("houses").find().collation(PT_CI).sort({ name: 1 }).toArray();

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
                  <span className="font-medium">{h.name}</span>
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
