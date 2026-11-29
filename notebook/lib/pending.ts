import type { Db, Filter } from "mongodb";
import type { House, Item } from "./types";

// design.md "Pending": what the next publish has to send
export const PENDING_ITEM: Filter<Item> = {
  $or: [{ status: { $in: ["draft", "removed"] } }, { $expr: { $gt: ["$updatedAt", "$publishedAt"] } }],
};

export async function pendingCount(db: Db): Promise<number> {
  const meta = await db.collection<{ _id: string; lastPublishedAt: Date | null }>("meta").findOne({ _id: "publish" });
  const last = meta?.lastPublishedAt ?? null;
  const [items, houses] = await Promise.all([
    db.collection<Item>("items").countDocuments(PENDING_ITEM),
    db.collection<House>("houses").countDocuments(last ? { updatedAt: { $gt: last } } : {}),
  ]);
  return items + houses;
}
