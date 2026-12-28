import { Suspense } from "react";
import { Gallery } from "@/components/Gallery";
import { NewsModal } from "@/components/NewsModal";
import { loadGallery } from "@/lib/catalog";

// The gallery (Req 10, 11). Reading searchParams makes the page render per request, so the first HTML already
// holds the filtered photos; the catalog fetches stay cached for 5 minutes (Req 7.9).
// shortcut: the whole catalog goes to the page and is filtered on the client; filter on the server past ~2000 items
export default async function Home({ searchParams }: PageProps<"/">) {
  await searchParams;
  const { items, houses } = await loadGallery();
  return (
    <>
      <h1 className="sr-only">Itens à venda</h1>
      <Suspense>
        <Gallery items={items} houses={houses} />
      </Suspense>
      <NewsModal />
    </>
  );
}
