// What one publish must do (design.md "Publish"). Pure: no imports, unit-tested with node --test.
// The script (scripts/publish.mts) only executes the plan against R2 and MongoDB.

export type PlanItem = {
  id: string;
  houseId: string;
  description: string;
  price: number;
  photos: string[];
  status: "draft" | "published" | "removed";
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  category?: string | null;
};
export type PlanHouse = { id: string; name: string; description: string; updatedAt: Date };

export type CatalogHouse = { id: string; name: string; description: string; itemCount: number; coverPhoto: string };
export type HouseFile = {
  house: { id: string; name: string; description: string };
  items: { id: string; description: string; price: number; photos: string[]; category: string }[];
};

export type Plan = {
  pending: boolean;
  uploadPhotos: string[]; // photos of draft items (new on the website)
  // catalog/house-<id>.json for every house; items: [] once a house has none, so the website stops showing it.
  // (Deleting the file would not work: Next caches only 200 responses and would keep serving the old one.)
  houseFiles: HouseFile[];
  houses: CatalogHouse[]; // catalog/houses.json
  markPublished: { id: string; updatedAt: Date }[]; // publishedAt := the updatedAt read now
  purge: { id: string; photos: string[] }[]; // removed items: R2 photos, local photos, DB doc
  counts: { added: number; updated: number; removed: number; photosUploaded: number; photosDeleted: number };
};

const isPending = (i: PlanItem) =>
  i.status !== "published" || i.publishedAt === null || i.updatedAt.getTime() > i.publishedAt.getTime();

export function planPublish(items: PlanItem[], houses: PlanHouse[], lastPublishedAt: Date | null): Plan {
  const visible = items.filter((i) => i.status !== "removed").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const drafts = visible.filter((i) => i.status === "draft");
  const updated = visible.filter((i) => i.status === "published" && isPending(i));
  const removed = items.filter((i) => i.status === "removed");
  const housesChanged = houses.some((h) => lastPublishedAt === null || h.updatedAt.getTime() > lastPublishedAt.getTime());

  const houseFiles: HouseFile[] = [];
  const catalog: CatalogHouse[] = [];
  for (const h of [...houses].sort((a, b) => a.name.localeCompare(b.name, "pt"))) {
    const own = visible.filter((i) => i.houseId === h.id);
    const house = { id: h.id, name: h.name, description: h.description };
    houseFiles.push({ house, items: own.map(({ id, description, price, photos, category }) => ({ id, description, price, photos, category: category ?? "Outros" })) });
    if (own.length === 0) continue; // Req 6.7: only houses with items are listed
    catalog.push({ ...house, itemCount: own.length, coverPhoto: own[0].photos[0] });
  }

  const uploadPhotos = drafts.flatMap((i) => i.photos);
  const purge = removed.map(({ id, photos }) => ({ id, photos }));
  return {
    pending: drafts.length + updated.length + removed.length > 0 || housesChanged,
    uploadPhotos,
    houseFiles,
    houses: catalog,
    markPublished: [...drafts, ...updated].map(({ id, updatedAt }) => ({ id, updatedAt })),
    purge,
    counts: {
      added: drafts.length,
      updated: updated.length,
      removed: removed.length,
      photosUploaded: uploadPhotos.length,
      photosDeleted: purge.reduce((n, p) => n + p.photos.length, 0),
    },
  };
}
