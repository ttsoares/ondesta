"use client";

import { useEffect, useRef } from "react";

let shown = false; // module scope, not state: survives going to an item and back, resets on a page refresh

// Opens once, when the visitor scrolls to the end of the gallery.
export function NewsModal() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // scroll event, not IntersectionObserver: a filtered list too short to scroll must not open it on load
    const onScroll = () => {
      if (shown || scrollY + innerHeight < document.documentElement.scrollHeight - 4) return; // 4: fractional scroll positions
      shown = true;
      dialog.current?.showModal();
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Novidades"
      aria-describedby="novidade-texto"
      className="m-auto max-h-[90svh] w-[min(24rem,calc(100vw-2rem))] rounded-2xl bg-parede p-6 text-tinta backdrop:bg-black/60"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/novidade.webp" alt="Temos novidades chegando!!" width={817} height={1026} fetchPriority="low" className="mx-auto h-auto max-h-[45svh] w-auto max-w-full rounded-lg" />
      <p id="novidade-texto" className="mt-5 text-lg leading-snug text-pretty">
        Todo sábado novos objetos são incluídos. Mas se buscas algo específico, que não esteja na lista, pode pedi-lo por nossos contatos.
      </p>
      <button type="button" onClick={() => dialog.current?.close()} className="mt-6 w-full rounded-md bg-tinta py-3 font-cond text-xl font-semibold text-parede">
        OK
      </button>
    </dialog>
  );
}
