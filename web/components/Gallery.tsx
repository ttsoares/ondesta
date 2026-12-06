"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { brl } from "@/lib/catalog";
import { SORTS, activeCount, applyFilters, categoriesIn, topCategories, parseFilters, toQuery, type Filters, type GalleryItem } from "@/lib/gallery";

type House = { id: string; name: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1); // the owner's words, verbatim otherwise
const plural = (n: number) => (n === 1 ? "1 item" : `${n} itens`);
// the two view switches (grid, slideshow) share one look
const view = "min-h-11 items-center rounded-md border border-tinta px-3 py-1 font-semibold transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:bg-tinta hover:text-parede"; // display set at each use (the grid one is hidden on phones)
const field = "min-h-11 rounded-md border border-linha bg-papel px-2 py-1.5 font-cond text-lg placeholder:text-grafite";

// design.md "Website v1.1 visual design": masonry gallery + filters in the URL (Req 10.1–10.2, 11.1–11.4, 13)
export function Gallery({ items, houses }: { items: GalleryItem[]; houses: House[] }) {
  const router = useRouter();
  const params = useSearchParams();
  // own state, not straight from the URL: the URL updates a moment after replace(), so a second change made
  // right away (type a price, then change the sort) would rebuild from the old URL and drop the first one
  const [f, setF] = useState(() => parseFilters(new URLSearchParams(params)));
  const written = useRef(new Set<string>()); // URLs this gallery wrote: when they arrive, they are not news
  useEffect(() => {
    const q = toQuery(parseFilters(new URLSearchParams(params)));
    if (written.current.delete(q)) return;
    setF(parseFilters(new URLSearchParams(params))); // Back or a shared link: the URL wins
  }, [params]);
  const found = useMemo(() => applyFilters(items, f), [items, f]);

  // Req 12.3: nothing found for the typed words → ask the AI for related words (after a pause, so typing
  // does not fire a request per key); the answer is cached on the server for 7 days
  const needAI = f.q.length >= 2 && found.length === 0;
  const [ai, setAi] = useState<{ q: string; words: string[] }>({ q: "", words: [] });
  useEffect(() => {
    if (!needAI) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/relacionados?q=${encodeURIComponent(f.q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((words: string[]) => setAi({ q: f.q, words }))
        .catch(() => {}); // aborted by a newer query
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [needAI, f.q]);
  const aiDone = needAI && ai.q === f.q;
  const related = useMemo(() => (aiDone && ai.words.length ? applyFilters(items, f, ai.words) : []), [aiDone, ai, items, f]);
  const list = needAI ? related : found;
  const cats = useMemo(() => categoriesIn(items), [items]);
  const top = useMemo(() => topCategories(items, 5), [items]);
  const sheet = useRef<HTMLDialogElement>(null);
  const query = toQuery(f);
  const active = activeCount(f);

  // replace, not push: typing a price must not fill the history; Back from an item still restores the list
  const set = (patch: Partial<Filters>) => {
    setF((prev) => {
      const next = { ...prev, ...patch };
      const q = toQuery(next);
      written.current.add(q);
      queueMicrotask(() => router.replace(q ? `/?${q}` : "/", { scroll: false })); // not during a render
      return next;
    });
  };
  const clear = () => set({ casa: "", cats: [], de: null, ate: null });

  if (items.length === 0) return <p className="mt-10 font-cond text-xl text-grafite">Nenhum item publicado ainda.</p>;

  const controls = <Controls f={f} houses={houses} cats={cats} top={top} set={set} />;

  return (
    <>
      <div className="hidden flex-wrap items-end gap-x-8 gap-y-4 border-y border-linha py-4 md:flex">{controls}</div>

      <div className="mt-4 mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-2 font-cond text-lg md:gap-x-5">
        <button
          type="button"
          onClick={() => sheet.current?.showModal()}
          className="min-h-11 rounded-md border border-tinta px-3 py-1 font-semibold md:hidden"
        >
          Filtros{active ? ` (${active})` : ""}
        </button>
        <p role="status" className="text-grafite">
          {!f.q
            ? plural(list.length)
            : !needAI
              ? <>{plural(list.length)} para “{f.q}”</>
              : !aiDone
                ? <>Nada com “{f.q}”. Procurando itens relacionados…</>
                : related.length
                  ? <>Nada com “{f.q}”. {related.length === 1 ? "1 item relacionado" : `${related.length} itens relacionados`} ({ai.words.slice(0, 4).join(", ")}…)</>
                  : <>Nenhum item encontrado para “{f.q}”.</>}
        </p>
        {active > 0 && (
          <button type="button" onClick={clear} className="hidden min-h-11 underline underline-offset-4 md:block">Limpar filtros</button>
        )}
        {f.q && (
          <button type="button" onClick={() => set({ q: "" })} className="min-h-11 underline underline-offset-4">Limpar busca</button>
        )}
        {/* the infinite grid is a tablet+ view (md, same breakpoint as the filter bar) */}
        <Link href="/infinito" className={`ml-auto hidden md:inline-flex ${view}`}>
          Ver em grade
        </Link>
        {list.length > 0 && !needAI && (
          <Link href={`/item/${list[0].id}${query ? `?${query}` : ""}`} className={`ml-auto inline-flex md:ml-0 ${view}`}>
            Ver em sequência
          </Link>
        )}
      </div>

      {/* phone: the filters are in a sheet, so show which ones are on; each chip removes its own filter */}
      {active > 0 && (
        <ul aria-label="Filtros ativos" className="-mt-2 mb-5 flex flex-wrap gap-2 md:hidden">
          {[
            ...(f.casa ? [{ label: houses.find((h) => h.id === f.casa)?.name ?? "Casa", off: { casa: "" } }] : []),
            ...f.cats.map((c) => ({ label: c, off: { cats: f.cats.filter((x) => x !== c) } })),
            ...(f.de !== null || f.ate !== null
              ? [{ label: f.ate === null ? `a partir de ${brl.format(f.de!)}` : f.de === null ? `até ${brl.format(f.ate)}` : `${brl.format(f.de)} a ${brl.format(f.ate)}`, off: { de: null, ate: null } }]
              : []),
          ].map(({ label, off }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => set(off)}
                aria-label={`Remover filtro: ${label}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-tinta bg-tinta py-1 pr-2.5 pl-3.5 font-cond text-lg text-parede"
              >
                {label}
                <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-[2.5] [stroke-linecap:round]">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
          {active > 1 && (
            <li className="flex items-center">
              <button type="button" onClick={clear} className="min-h-11 px-1 font-cond text-lg underline underline-offset-4">Limpar filtros</button>
            </li>
          )}
        </ul>
      )}

      {needAI && !aiDone ? null : list.length === 0 ? (
        <div className="mt-10 font-cond text-xl">
          <p>{f.q ? "Nenhum item encontrado." : "Nenhum item com esses filtros."}</p>
          <button type="button" onClick={() => router.replace("/", { scroll: false })} className="mt-3 min-h-11 rounded-md bg-tinta px-4 py-2 font-semibold text-parede">
            Ver todos os itens
          </button>
        </div>
      ) : (
        /* md+: column width, not count — the browser fits as many 15rem columns as the window holds,
            so page zoom in → fewer, bigger photos; zoom out → more, smaller ones */
        <ul className="columns-2 gap-3 md:columns-[15rem] md:gap-5">
          {list.map((i, n) => (
            <li key={i.id} className="mb-3 break-inside-avoid md:mb-5">
              <Link href={`/item/${i.id}${query ? `?${query}` : ""}`} className="relative block overflow-hidden rounded-lg transition-transform duration-300 hover:z-10 hover:scale-[1.07] hover:shadow-xl focus-visible:z-10 focus-visible:scale-[1.07] motion-reduce:transition-none">
                {/* plain img: photos come straight from R2 (no Vercel image optimization, free tier).
                    width/height give the usual phone-photo shape until the real one loads */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.thumbs[0]} alt={i.description} width={1200} height={1600} loading={n < 4 ? "eager" : "lazy"} className="block h-auto w-full bg-white/40" />
                {i.photos.length > 1 && (
                  <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 font-cond text-base leading-tight font-semibold text-white">
                    {/* two stacked frames: "more photos inside" */}
                    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="7" y="7" width="14" height="14" rx="2" />
                      <path d="M3 17V5a2 2 0 0 1 2-2h12" />
                    </svg>
                    {i.photos.length}
                    <span className="sr-only"> fotos</span>
                  </span>
                )}
                <span className="absolute top-2 right-2 -rotate-3 rounded-sm bg-etiqueta px-2 text-black pt-0.5 font-cond text-lg leading-tight font-bold md:text-xl">
                  {brl.format(i.price)}
                </span>
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-3 pt-12 pb-3 text-white">
                  <span className="line-clamp-2 text-base leading-snug md:text-lg">{cap(i.description)}</span>
                  <span className="mt-1 block font-cond text-sm text-white/85 md:text-base">{i.houseName}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* phone: the same controls in a bottom sheet (Req 13.3); <dialog> gives focus trap and Esc */}
      <dialog
        ref={sheet}
        aria-label="Filtros"
        className="m-0 mt-auto max-h-[85vh] w-full max-w-none rounded-t-2xl bg-parede p-6 backdrop:bg-black/40 md:hidden"
      >
        <div className="flex flex-col gap-5">{controls}</div>
        <button type="button" onClick={() => sheet.current?.close()} className="mt-6 w-full rounded-md bg-tinta py-3 font-cond text-xl font-semibold text-parede">
          Ver {plural(list.length)}
        </button>
      </dialog>
    </>
  );
}

function Controls({ f, houses, cats, top, set }: { f: Filters; houses: House[]; cats: string[]; top: Set<string>; set: (p: Partial<Filters>) => void }) {
  const [more, setMore] = useState(false);
  const shown = more ? cats : cats.filter((c) => top.has(c) || f.cats.includes(c)); // a chosen category never hides
  const hidden = cats.length - shown.length;
  const digits = (v: string) => (v.replace(/\D/g, "") === "" ? null : Number(v.replace(/\D/g, "")));
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-cond text-base text-grafite">Casa</span>
        <select value={f.casa} onChange={(e) => set({ casa: e.target.value })} className={field}>
          <option value="">Todas as casas</option>
          {houses.map((h) => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>
      </label>

      <fieldset className="flex min-w-0 flex-col gap-1">
        <legend className="mb-1 font-cond text-base text-grafite">Categoria</legend>
        <div className="flex flex-wrap gap-2">
          {shown.map((c) => {
            const on = f.cats.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => set({ cats: on ? f.cats.filter((x) => x !== c) : [...f.cats, c] })}
                className={`min-h-11 rounded-md border px-3 py-1 font-cond text-lg ${on ? "border-tinta bg-tinta text-parede" : "border-linha bg-papel"}`}
              >
                {c}
              </button>
            );
          })}
          {(more || hidden > 0) && (
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="min-h-11 px-1 font-cond text-lg underline underline-offset-4">
              {more ? "Menos categorias" : `Mais categorias (${hidden})`}
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 font-cond text-base text-grafite">Preço (R$)</legend>
        <div className="flex items-center gap-2 font-cond text-lg">
          <input aria-label="Preço mínimo" inputMode="numeric" placeholder="de" value={f.de ?? ""} onChange={(e) => set({ de: digits(e.target.value) })} className={`${field} w-24`} />
          <span aria-hidden>–</span>
          <input aria-label="Preço máximo" inputMode="numeric" placeholder="até" value={f.ate ?? ""} onChange={(e) => set({ ate: digits(e.target.value) })} className={`${field} w-24`} />
        </div>
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className="font-cond text-base text-grafite">Ordenar</span>
        <select value={f.ordem} onChange={(e) => set({ ordem: e.target.value as Filters["ordem"] })} className={field}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </label>
    </>
  );
}
