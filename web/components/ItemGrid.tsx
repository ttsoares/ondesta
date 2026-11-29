import Link from "next/link";
import { brl, photoUrl, type CatalogItem } from "@/lib/catalog";

// Req 7.3: photo grid with price
export function ItemGrid({ items }: { items: CatalogItem[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((it) => (
        <li key={it.id}>
          <Link href={`/item/${it.id}`} className="group block">
            {/* plain img: photos come straight from R2, no Vercel image optimization (free tier) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(it.photos[0])} alt={it.description} loading="lazy" className="aspect-square w-full rounded object-cover group-hover:opacity-90" />
            <p className="mt-2 text-lg font-semibold">{brl.format(it.price)}</p>
            <p className="line-clamp-2 text-sm text-zinc-700">{it.description}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
