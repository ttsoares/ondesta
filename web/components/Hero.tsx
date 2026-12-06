"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Opening hero, only on a fresh load of the plain home page (owner's choice, 2026-12-01): a search, a filter or
// Back from an item go straight to the gallery. Scrolling one screen splits the name apart, fades the photo
// and brings the gallery (already underneath) into focus. Same idea as faccin.com.br, without GSAP.
// shortcut: the photo is a Google Street View capture, credited; replace public/hero/* with the owner's own photo.
export function Hero() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [on, setOn] = useState(() => pathname === "/" && params.size === 0);
  const stage = useRef<HTMLDivElement>(null);

  if (on && pathname !== "/") setOn(false); // once the visitor leaves the home page, the hero is gone for this visit

  useEffect(() => {
    const el = stage.current;
    if (!on || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const p = Math.min(1, Math.max(0, scrollY / innerHeight));
      el.style.setProperty("--p", String(p));
      el.dataset.past = String(p > 0.5); // the faded "Ver os itens" button must not catch clicks meant for the gallery
      root.classList.toggle("hero-blur", p < 1); // a filter on the gallery costs paint: only while it is blurred
      root.style.setProperty("--hero-blur", `${Math.ceil((1 - p) * 3) * 2}px`); // 3 steps: a new blur radius repaints the whole gallery
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      root.classList.remove("hero-blur");
    };
  }, [on]);

  if (!on) return null;

  // Two screens tall, pulled back by one: the sticky stage stays put for the first screen of scrolling while the
  // header and gallery slide up underneath it. With reduced motion it is a plain one-screen section.
  return (
    <section className="pointer-events-none relative z-20 h-[200svh] -mb-[100svh] motion-reduce:mb-0 motion-reduce:h-svh">
      <div ref={stage} className="group sticky top-0 h-svh overflow-hidden [--p:0]">
        <div className="absolute inset-0 opacity-[calc(1-var(--p))]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hero/fachada-1000.webp"
            srcSet="/hero/fachada-1000.webp 1000w, /hero/fachada-2000.webp 2000w"
            sizes="(orientation: portrait) 200vh, 100vw"
            alt="A fachada do Artequário, com o letreiro e o jardim"
            width={2000}
            height={1008}
            fetchPriority="high"
            className="h-full w-full object-cover object-[65%_50%]"
          />
          {/* dark veil: white words over a bright sky need it for contrast */}
          <span aria-hidden className="absolute inset-0 bg-black/40" />
          <small className="absolute right-3 bottom-2 rounded-sm bg-black/70 px-1.5 py-0.5 font-cond text-sm text-white">Imagem: © Google</small>
        </div>
        {/* the site's name in the header logo's own spot: the real header is one screen below */}
        <p className="absolute top-0 left-0 px-6 pt-6 font-serif text-3xl font-bold tracking-tight text-white opacity-[calc(1-var(--p))] [text-shadow:0_1px_12px_rgb(0_0_0/0.5)] md:px-10 md:pt-8">
          <span className="inline-flex min-h-11 items-center">OndÈstá?</span>
        </p>
        <p className="absolute inset-0 flex flex-col items-center justify-center text-center font-serif text-[clamp(3rem,15vw,11rem)] leading-none font-bold text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.45)]">
          <span className="block translate-x-[calc(var(--p)*var(--p)*-110vw)]">Artequário</span>
          <span className="block translate-x-[calc(var(--p)*var(--p)*110vw)]">Kirsch</span>
        </p>
        <button
          type="button"
          onClick={() => scrollTo({ top: innerHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
          className="pointer-events-auto absolute bottom-10 group-data-[past=true]:invisible left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-white/70 bg-black/35 px-5 font-cond text-xl font-semibold text-white opacity-[calc(1-2*var(--p))] backdrop-blur-sm transition-colors duration-200 hover:bg-black/55"
        >
          Ver os itens
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
    </section>
  );
}
