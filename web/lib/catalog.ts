// Reads the catalog the notebook publishes to R2 (design.md "Publish" layout).
// Types copied from notebook/lib/planPublish.ts (design: copied, not packaged).
// shortcut: copied types, upgrade to a workspace package if they start to drift.
import { idTime, type GalleryItem } from "./gallery.ts";

export type CatalogHouse = { id: string; name: string; description: string; itemCount: number; coverPhoto: string };
export type CatalogItem = { id: string; description: string; price: number; photos: string[]; category?: string }; // category: v1.1
export type HouseFile = { house: { id: string; name: string; description: string }; items: CatalogItem[] };

const ID = /^[0-9a-f]{24}$/; // only Mongo ids ever reach the R2 URL

function base() {
  const url = process.env.CATALOG_URL;
  if (!url) throw new Error("CATALOG_URL não configurado");
  return url.replace(/\/+$/, "");
}

// null on 404 (unknown house), throws on anything else (catalog unavailable → app/error.tsx)
async function get<T>(path: string): Promise<T | null> {
  const res = await fetch(`${base()}/${path}`, { next: { revalidate: 300 } }); // Req 7.9: new catalog within 5 min
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Catálogo indisponível (${res.status} em ${path})`);
  return res.json();
}

export const photoUrl = (file: string) => `${base()}/photos/${file}`;
// small copy made at publish (notebook/lib/brighten.ts thumbKey): gallery cards and the slideshow strip
export const thumbUrl = (file: string) => `${base()}/thumbs/${file.replace(/\.jpg$/, ".webp")}`;

export const loadHouses = async () => (await get<CatalogHouse[]>("catalog/houses.json")) ?? [];

export const loadHouse = (id: string) => (ID.test(id) ? get<HouseFile>(`catalog/house-${id}.json`) : Promise.resolve(null));

// Every item with its house: for the item page and search (≤10 houses, each file fetched once and cached)
export async function loadAllItems() {
  const files = await Promise.all((await loadHouses()).map((h) => loadHouse(h.id)));
  return files.flatMap((f) => (f ? f.items.map((item) => ({ item, house: f.house })) : []));
}

export const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

// What the gallery and the slideshow need: every item with its house, photo URLs and creation time (Req 10, 11)
export async function loadGallery(): Promise<{ items: GalleryItem[]; houses: { id: string; name: string }[] }> {
  const [houses, all] = await Promise.all([loadHouses(), loadAllItems()]);
  return {
    houses: houses.map(({ id, name }) => ({ id, name })),
    items: all.map(({ item, house }) => ({
      id: item.id,
      description: item.description,
      price: item.price,
      photos: item.photos.map(photoUrl),
      thumbs: item.photos.map(thumbUrl),
      category: item.category ?? "Outros", // catalogs published before v1.1 have no category
      houseId: house.id,
      houseName: house.name,
      ts: idTime(item.id),
    })),
  };
}
