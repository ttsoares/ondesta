import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Slideshow } from "@/components/Slideshow";
import { brl, loadGallery } from "@/lib/catalog";

const find = async (id: string) => (await loadGallery()).items.find((i) => i.id === id);

// Req 10.6: a shared /item/<id> link shows the item's description, price and photo in WhatsApp and the like
export async function generateMetadata({ params }: PageProps<"/item/[id]">): Promise<Metadata> {
  const item = await find((await params).id);
  if (!item) return {};
  const title = `${item.description.charAt(0).toUpperCase()}${item.description.slice(1)} · ${brl.format(item.price)}`;
  return { title, description: `${item.houseName} · OndÈstá?`, openGraph: { title, images: [item.photos[0]] } };
}

// The slideshow view (Req 10.3–10.6). No buy/contact button (Req 7.8).
export default async function ItemPage({ params, searchParams }: PageProps<"/item/[id]">) {
  const { id } = await params;
  await searchParams; // per-request render: the first HTML already knows the list position
  const { items } = await loadGallery();
  if (!items.some((i) => i.id === id)) notFound();
  return (
    <Suspense>
      <Slideshow key={id} items={items} id={id} />
    </Suspense>
  );
}
