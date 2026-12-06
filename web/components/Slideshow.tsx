"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { brl } from "@/lib/catalog";
import { applyFilters, neighbors, parseFilters, toQuery, type GalleryItem } from "@/lib/gallery";

const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("R. Kraemer-Eck, 2720, Picada São Jacob, Sapiranga - RS")}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const arrow = "flex h-11 w-11 items-center justify-center rounded-md font-cond text-3xl leading-none";

// design.md "Slideshow / item view" (Req 10.3–10.6). Keyed by item id in the page, so the photo choice resets.
export function Slideshow({ items, id }: { items: GalleryItem[]; id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const query = toQuery(parseFilters(new URLSearchParams(params)));
  const fromGrid = params.get("vista") === "infinito"; // experiment/infinite-grid: close returns to /infinito
  const qs = [query, fromGrid && "vista=infinito"].filter(Boolean).join("&").replace(/^(?=.)/, "?");
  const home = fromGrid ? "/infinito" : `/${qs}`;
  const item = items.find((i) => i.id === id)!; // the page returns 404 before we get here
  const nav = useMemo(() => neighbors(applyFilters(items, parseFilters(new URLSearchParams(query))), id), [items, query, id]);
  const [photo, setPhoto] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // replace: moving between slides does not pile up history, so Back returns to the gallery
  const go = (to: GalleryItem | null | undefined) => to && router.replace(`/item/${to.id}${qs}`, { scroll: false });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowLeft") go(nav?.prev);
      else if (e.key === "ArrowRight") go(nav?.next);
      else if (e.key === "Escape") router.push(home);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const n = item.photos.length;
  return (
    <article>
      <p className="mb-2 flex justify-end font-cond text-lg md:mb-5">
        <Link href={home} className="inline-flex min-h-11 items-center underline underline-offset-4">{fromGrid ? "Voltar à grade" : "Voltar à lista"}</Link>
      </p>

      <div className="grid gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-12">
        <div
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchCancel={() => (touch.current = null)}
          onTouchEnd={(e) => {
            const start = touch.current;
            touch.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            // clearly sideways only: a diagonal page scroll must not jump to another item
            if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? nav?.next : nav?.prev); // swipe left = next
          }}
        >
          <div className="relative mx-auto w-fit max-w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={item.photos[photo]}
              src={item.photos[photo]}
              alt={n > 1 ? `Foto ${photo + 1} de ${n}: ${item.description}` : item.description}
              className="mx-auto block h-auto max-h-[40svh] w-auto md:max-h-[75vh] max-w-full animate-[fade_200ms_ease-out] rounded-lg motion-reduce:animate-none"
            />
            {/* phone only: the price on the photo, like the gallery cards, so it shows without scrolling (the one below is read aloud) */}
            <span aria-hidden className="absolute top-2 right-2 -rotate-3 rounded-sm bg-etiqueta px-2 pt-0.5 font-cond text-xl leading-tight font-bold text-black md:hidden">
              {brl.format(item.price)}
            </span>
          </div>
        </div>

        {/* phone: flex column so the buy line, then the thumbs (both order-first, DOM order) sit right under the photo,
            above the fixed bottom bar; desktop: plain block */}
        <div className="flex flex-col items-start md:block">
          <h1 className="text-2xl leading-snug md:text-4xl md:leading-tight">{cap(item.description)}</h1>
          <p className="mt-6 inline-block -rotate-2 rounded-sm bg-etiqueta px-3 text-black pt-1 font-cond text-3xl font-bold md:text-4xl">
            {brl.format(item.price)}
          </p>
          {/* no buy button by design (Req 7.8): say how to buy instead (owner's choice 2026-12-06) */}
          <p className="order-first -mt-4 mb-4 font-cond text-lg text-pretty text-grafite md:order-none md:mt-5 md:mb-0">
            Para comprar, venha à R. Kraemer-Eck, 2720, Picada São Jacob, Sapiranga.{" "}
            <a href={MAP} target="_blank" rel="noopener noreferrer" className="py-3 whitespace-nowrap text-tinta underline underline-offset-4" /* inline padding: 44px tap area, line height unchanged */>
              Abrir no mapa
            </a>
          </p>
          <dl className="mt-8 grid grid-cols-[auto_1fr] items-center gap-x-5 font-cond text-xl">
            <dt className="text-grafite">Casa</dt>
            <dd>
              <Link href={`/?casa=${item.houseId}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{item.houseName}</Link>
            </dd>
            <dt className="text-grafite">Categoria</dt>
            <dd>
              <Link href={`/?cat=${encodeURIComponent(item.category)}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{item.category}</Link>
            </dd>
          </dl>
          {n > 1 && (
            <div className="order-first mb-6 flex flex-wrap gap-3 md:order-none md:mb-0 md:mt-8">
              {item.photos.map((p, i) => (
                <button
                  key={p}
                  type="button"
                  aria-label={`Ver foto ${i + 1} de ${n}`}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                  className={`overflow-hidden rounded-md border-2 ${i === photo ? "border-tinta" : "border-transparent"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.thumbs[i]} alt="" className="h-16 w-12 object-cover md:h-20 md:w-16" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {nav && nav.total > 1 && (
        <nav aria-label="Navegar entre itens" className="fixed inset-x-0 bottom-0 border-t border-linha bg-parede">
          <div aria-hidden className="h-0.5 bg-tinta" style={{ width: `${((nav.pos + 1) / nav.total) * 100}%` }} />
          <div className="flex items-center gap-3 px-6 py-2 md:px-10">
            {/* desktop only: on a phone the full description is right above */}
            <p className="hidden min-w-0 flex-1 truncate md:block">
              {cap(item.description)} <span className="font-cond text-grafite">{item.houseName}</span>
            </p>
            <span className="flex-1 md:hidden" />
            {nav.prev ? (
              <Link href={`/item/${nav.prev.id}${qs}`} replace scroll={false} aria-label="Item anterior" className={arrow}>‹</Link>
            ) : (
              <span aria-hidden className={`${arrow} opacity-30`}>‹</span>
            )}
            <span className="font-cond text-lg tabular-nums">
              {nav.pos + 1} de {nav.total}
            </span>
            {nav.next ? (
              <Link href={`/item/${nav.next.id}${qs}`} replace scroll={false} aria-label="Próximo item" className={arrow}>›</Link>
            ) : (
              <span aria-hidden className={`${arrow} opacity-30`}>›</span>
            )}
          </div>
        </nav>
      )}
    </article>
  );
}
