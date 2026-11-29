import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import type { House } from "@/lib/types";
import { EditDescriptionForm } from "../../HouseForms";

export default async function HousePage({ params }: PageProps<"/houses/[id]">) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const db = await getDb();
  const house = await db.collection<House>("houses").findOne({ _id: new ObjectId(id) });
  if (!house) notFound();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/" className="text-sm underline">← Casas</Link>
      <h1 className="text-2xl font-semibold">{house.name}</h1>
      <EditDescriptionForm id={id} description={house.description} />
    </div>
  );
}
