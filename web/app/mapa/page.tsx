import type { Metadata } from "next";

// Opened in a new window from every address on the site, so clients can find the shop.
export const metadata: Metadata = { title: "Como chegar · OndÈstá?" };

const EMBED =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3468.7465669977173!2d-51.03598348845308!3d-29.61105271121207!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x9519473802d9b66f%3A0x7d0516dfb32382bd!2sR.%20Kraemer-Eck%2C%202720%20-%20Picada%20S%C3%A3o%20Jacob%2C%20Sapiranga%20-%20RS%2C%2093815-016!5e0!3m2!1spt-BR!2sbr!4v1797769900263!5m2!1spt-BR!2sbr";

export default function Mapa() {
  return (
    <>
      <h1 className="mb-6 font-cond text-2xl">R. Kraemer-Eck, 2720 - Picada São Jacob, Sapiranga - RS, 93815-016</h1>
      <iframe
        src={EMBED}
        title="Mapa: R. Kraemer-Eck, 2720, Sapiranga"
        className="aspect-[4/3] w-full max-w-4xl border-0"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </>
  );
}
