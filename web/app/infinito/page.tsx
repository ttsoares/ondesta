import { FisheyeInfiniteGrid } from "@/components/InfiniteGrid";
import type { Metadata } from "next";
import Link from "next/link";
import { brl, loadGallery } from "@/lib/catalog";

// Experiment (branch experiment/infinite-grid): the whole catalog as one draggable, endless field.
// R2 sends no CORS headers and WebGL refuses cross-origin pixels, so photos go through Next's
// same-origin image optimizer (remotePatterns in next.config.ts).
export const metadata: Metadata = { title: "Navegar · OndEsta" };

export default async function Infinito() {
  const { items } = await loadGallery();
  if (items.length === 0) return <p className="font-cond text-xl">Nenhum item publicado ainda.</p>;
  const tiles = items.map((i) => ({
    image: `/_next/image?url=${encodeURIComponent(i.thumbs[0])}&w=640&q=75`,
    alt: i.description,
    title: i.description,
    meta: brl.format(i.price),
    href: `/item/${i.id}?vista=infinito`,
  }));
  return (
    <>
      <h1 className="sr-only">Todos os itens, em grade infinita</h1>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="hidden font-cond text-lg text-grafite md:block">Arraste para explorar. Pelo teclado: setas e Enter.</p>
        <p className="font-cond text-lg md:hidden">A navegação livre é para telas a partir de tablet. Use a vista normal.</p>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-md border border-tinta px-3 py-1 font-cond text-lg font-semibold transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:bg-tinta hover:text-parede">Normal</Link>
      </div>
      {/* shortcut: hidden by CSS, so a phone that opens /infinito directly still loads the photos; gate in JS if that matters */}
      <div className="hidden h-[78vh] overflow-hidden md:block rounded-lg border border-linha">
        {/* hoverNudge 0: the drift never stops while the mouse is inside, so the hover card would slide off its tile */}
        <FisheyeInfiniteGrid items={tiles} theme="light" hoverNudge={0} />
      </div>
    </>
  );
}
