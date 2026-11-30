import { notFound, redirect } from "next/navigation";
import { loadHouse } from "@/lib/catalog";

// v1.1: a house is a gallery filter. Old links keep working; a house with no items left is still 404 (Task 10).
export default async function HousePage({ params }: PageProps<"/casa/[id]">) {
  const { id } = await params;
  const file = await loadHouse(id);
  if (!file || file.items.length === 0) notFound();
  redirect(`/?casa=${id}`);
}
