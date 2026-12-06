// Gallery filters (Req 11.1–11.4): parsed from and written to the URL, applied on the client. Pure, unit-tested.
import { matchesAny, score } from "./search.ts";

export type GalleryItem = {
  id: string;
  description: string;
  price: number;
  photos: string[]; // URLs; the gallery shows the first
  thumbs: string[]; // same photos, ~600 px wide: gallery cards and the slideshow strip
  category: string;
  houseId: string;
  houseName: string;
  ts: number; // seconds, from the Mongo ObjectId: "newest" without a date in the catalog
};

export type Sort = "recentes" | "menor" | "maior";
export type Filters = { casa: string; cats: string[]; de: number | null; ate: number | null; ordem: Sort; q: string };

export const SORTS: { value: Sort; label: string }[] = [
  { value: "recentes", label: "Mais recentes" },
  { value: "menor", label: "Menor preço" },
  { value: "maior", label: "Maior preço" },
];

export const idTime = (id: string) => parseInt(id.slice(0, 8), 16) || 0;

const num = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

export function parseFilters(p: URLSearchParams): Filters {
  const ordem = p.get("ordem");
  return {
    casa: p.get("casa") ?? "",
    cats: (p.get("cat") ?? "").split(",").map((c) => c.trim()).filter(Boolean),
    de: num(p.get("de")),
    ate: num(p.get("ate")),
    ordem: ordem === "menor" || ordem === "maior" ? ordem : "recentes",
    q: (p.get("q") ?? "").trim(),
  };
}

// Only non-default values, in a stable order: short, shareable URLs (Req 11.2)
export function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.casa) p.set("casa", f.casa);
  if (f.cats.length) p.set("cat", f.cats.join(","));
  if (f.de !== null) p.set("de", String(f.de));
  if (f.ate !== null) p.set("ate", String(f.ate));
  if (f.ordem !== "recentes") p.set("ordem", f.ordem);
  return p.toString();
}

// Filters that narrow the list (search is shown on its own, so it is not counted)
export const activeCount = (f: Filters) => (f.casa ? 1 : 0) + f.cats.length + (f.de !== null || f.ate !== null ? 1 : 0);

// related: words from the AI fallback (Req 12.3); when given, they replace the typed query (any one matches)
export function applyFilters(items: GalleryItem[], f: Filters, related?: string[]): GalleryItem[] {
  const rank = new Map<string, number>(); // search score, for "exact matches first"
  const out = items.filter((i) => {
    if (f.casa && i.houseId !== f.casa) return false;
    if (f.cats.length && !f.cats.includes(i.category)) return false;
    if (f.de !== null && i.price < f.de) return false;
    if (f.ate !== null && i.price > f.ate) return false;
    if (related) return matchesAny(i.description, related);
    if (!f.q) return true;
    const s = score(i.description, f.q);
    rank.set(i.id, s);
    return s > 0;
  });
  const byNew = (a: GalleryItem, b: GalleryItem) => b.ts - a.ts || a.id.localeCompare(b.id);
  if (f.ordem === "menor") return out.sort((a, b) => a.price - b.price || byNew(a, b));
  if (f.ordem === "maior") return out.sort((a, b) => b.price - a.price || byNew(a, b));
  // default order with a search: exact matches before typo matches (Req 12.1), newest first within each
  return out.sort((a, b) => (rank.get(b.id) ?? 0) - (rank.get(a.id) ?? 0) || byNew(a, b));
}

// Categories present in the items, alphabetical (pt) with "Outros" last: same order as the notebook's list
export const categoriesIn = (items: GalleryItem[]) =>
  [...new Set(items.map((i) => i.category))].sort((a, b) =>
    a === "Outros" ? 1 : b === "Outros" ? -1 : a.localeCompare(b, "pt"),
  );

// The n categories with the most items (ties: alphabetical), shown as chips; the rest sit behind "Mais categorias"
export function topCategories(items: GalleryItem[], n: number) {
  const count = new Map<string, number>();
  for (const i of items) count.set(i.category, (count.get(i.category) ?? 0) + 1);
  return new Set([...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt")).slice(0, n).map(([c]) => c));
}

// Slideshow position (Req 10.3): null when the item is not in the filtered list (shown on its own, no prev/next)
export function neighbors(list: GalleryItem[], id: string) {
  const pos = list.findIndex((i) => i.id === id);
  if (pos < 0) return null;
  return { pos, total: list.length, prev: list[pos - 1] ?? null, next: list[pos + 1] ?? null };
}
