"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Header search: on the gallery it keeps the other filters; elsewhere it opens the gallery with ?q= (Req 7.6)
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = pathname === "/" ? (params.get("q") ?? "") : "";

  return (
    <form
      role="search"
      className="flex min-w-0 flex-1 basis-64 md:max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        const next = new URLSearchParams(pathname === "/" ? params : undefined);
        if (q) next.set("q", q);
        else next.delete("q");
        router.push(`/${next.size ? `?${next}` : ""}`);
      }}
    >
      <label htmlFor="q" className="sr-only">Buscar itens</label>
      <input
        key={current} /* reset when Back changes the query */
        id="q"
        name="q"
        type="search"
        defaultValue={current}
        placeholder="Buscar itens…"
        className="min-w-0 flex-1 border-b-2 border-tinta bg-transparent px-1 py-2 font-cond text-xl placeholder:text-grafite focus-visible:outline-offset-4"
      />
      <button className="ml-3 rounded-md bg-tinta px-4 font-cond text-lg font-semibold text-parede">Buscar</button>
    </form>
  );
}
