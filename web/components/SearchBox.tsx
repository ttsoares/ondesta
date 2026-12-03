"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Header search. On the gallery the list follows the typing (Req 12.2), keeping the other filters; elsewhere
// Buscar opens the gallery with ?q=. The query is always in the URL (Req 7.6).
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const onGallery = pathname === "/";
  const current = onGallery ? (params.get("q") ?? "") : "";
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(current);
  // follow the URL (Back, "Limpar busca", another page) but never while the visitor is typing here
  useEffect(() => {
    if (document.activeElement !== input.current) setValue(current);
  }, [current]);

  const url = (q: string) => {
    const next = new URLSearchParams(onGallery ? params : undefined);
    if (q.trim()) next.set("q", q.trim());
    else next.delete("q");
    return `/${next.size ? `?${next}` : ""}`;
  };

  return (
    <form
      role="search"
      className="flex min-w-0 flex-1 basis-64 md:max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        router.push(url(String(new FormData(e.currentTarget).get("q") ?? "")));
      }}
    >
      <label htmlFor="q" className="sr-only">Buscar itens</label>
      <input
        ref={input}
        id="q"
        name="q"
        type="search"
        value={value}
        placeholder="Buscar itens…"
        onChange={(e) => {
          const q = e.target.value;
          setValue(q);
          if (!onGallery) return;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => router.replace(url(q), { scroll: false }), 300); // a pause, not every key
        }}
        className="min-w-0 flex-1 border-b-2 border-tinta bg-transparent px-1 py-2 font-cond text-xl placeholder:text-grafite focus-visible:outline-offset-4"
      />
      <button className="ml-3 rounded-md bg-tinta px-4 font-cond text-lg font-semibold text-parede transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:bg-grafite">Buscar</button>
    </form>
  );
}
