import { Suspense } from "react";
import { Gallery } from "@/components/Gallery";
import { loadAllItems, loadHouses, photoUrl } from "@/lib/catalog";
import { idTime } from "@/lib/gallery";

// The gallery (Req 10, 11). Reading searchParams makes the page render per request, so the first HTML already
// holds the filtered photos; the catalog fetches stay cached for 5 minutes (Req 7.9).
// shortcut: the whole catalog goes to the page and is filtered on the client; filter on the server past ~2000 items
export default async function Home({ searchParams }: PageProps<"/">) {
  await searchParams;
  const [houses, all] = await Promise.all([loadHouses(), loadAllItems()]);
  const items = all.map(({ item, house }) => ({
    id: item.id,
    description: item.description,
    price: item.price,
    photo: photoUrl(item.photos[0]),
    category: item.category ?? "Outros", // catalogs published before v1.1 have no category
    houseId: house.id,
    houseName: house.name,
    ts: idTime(item.id),
  }));
  return (
    <Suspense>
      <Gallery items={items} houses={houses.map(({ id, name }) => ({ id, name }))} />
    </Suspense>
  );
}
