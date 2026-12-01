"use server";

import { rm } from "node:fs/promises";
import path from "node:path";
import { MongoServerError, ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/mongodb";
import { PHOTOS_DIR } from "@/lib/photos";
import type { House, Item } from "@/lib/types";
import { isCategory } from "@/lib/categories";
import { canReachCloudflare, maskSecrets, publish } from "@/lib/publish";
import { DESCRIPTION_MAX, validateItem } from "@/lib/validateItem";

export type FormState = { error?: string; ok?: boolean };

const NAME_MAX = 100;
// Every change can move the header's pending count, so refresh the whole app
const refreshAll = () => revalidatePath("/", "layout");

export async function createHouse(_prev: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const description = String(form.get("description") ?? "").trim();
  if (!name) return { error: "Informe o nome da casa." };
  if (name.length > NAME_MAX) return { error: `Nome com no máximo ${NAME_MAX} caracteres.` };
  if (description.length > DESCRIPTION_MAX)
    return { error: `Descrição com no máximo ${DESCRIPTION_MAX} caracteres.` };

  try {
    const now = new Date();
    const db = await getDb();
    await db
      .collection<Omit<House, "_id">>("houses")
      .insertOne({ name, description, createdAt: now, updatedAt: now });
  } catch (err) {
    // Unique index with pt collation catches case/accent variants (Req 1.2; HTTP 409 on the API)
    if (err instanceof MongoServerError && err.code === 11000)
      return { error: "Já existe uma casa com este nome" };
    throw err;
  }
  refreshAll();
  return { ok: true };
}

export async function updateHouseDescription(_prev: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  const description = String(form.get("description") ?? "").trim();
  if (!ObjectId.isValid(id)) return { error: "Casa inválida." };
  if (description.length > DESCRIPTION_MAX)
    return { error: `Descrição com no máximo ${DESCRIPTION_MAX} caracteres.` };

  const db = await getDb();
  // updatedAt bump marks the house's catalog as pending (Req 1.4)
  const res = await db
    .collection<House>("houses")
    .updateOne({ _id: new ObjectId(id) }, { $set: { description, updatedAt: new Date() } });
  if (res.matchedCount === 0) return { error: "Casa não encontrada." };
  refreshAll();
  return { ok: true };
}

// Req 4.3/4.4: same validation as the phone route; the updatedAt bump makes a published item pending
export async function updateItem(_prev: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  if (!ObjectId.isValid(id)) return { error: "Item inválido." };
  const v = validateItem({ description: form.get("description"), price: form.get("price") });
  if (!v.ok) return { error: v.error };
  // Req 11.6: a category picked here is the owner's; "" leaves it to the AI (an earlier owner choice is dropped)
  const picked = String(form.get("category") ?? "");
  if (picked && !isCategory(picked)) return { error: "Categoria inválida." };
  const db = await getDb();
  const items = db.collection<Item>("items");
  const _id = new ObjectId(id);
  const before = await items.findOne({ _id, status: { $ne: "removed" } }, { projection: { category: 1, categoryBy: 1 } });
  if (!before) return { error: "Item não encontrado." };
  const category = picked
    ? { category: picked, categoryBy: "owner" as const }
    : before.categoryBy === "owner"
      ? { category: null, categoryBy: null } // owner gave it back to the AI: classified on the next publish
      : {};
  const res = await items.updateOne({ _id, status: { $ne: "removed" } }, { $set: { ...v.value, ...category, updatedAt: new Date() } });
  if (res.matchedCount === 0) return { error: "Item não encontrado." };
  refreshAll();
  return { ok: true };
}

// Req 4.6/4.7: never published → gone now with its photos; published → "removed", purged by the next publish
export async function deleteItem(_prev: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  if (!ObjectId.isValid(id)) return { error: "Item inválido." };
  const items = (await getDb()).collection<Item>("items");
  const _id = new ObjectId(id);
  const draft = await items.findOneAndDelete({ _id, publishedAt: null });
  if (draft) {
    // DB first: if a file delete fails we only leave an unused file, never an item without photos
    await Promise.all(draft.photos.map((f) => rm(path.join(PHOTOS_DIR, f), { force: true })));
  } else {
    const res = await items.updateOne({ _id, status: "published" }, { $set: { status: "removed", updatedAt: new Date() } });
    if (res.matchedCount === 0) return { error: "Item não encontrado." };
  }
  refreshAll();
  return { ok: true };
}

// Req 14: the "Publicar" button. One publish at a time per app process (design.md "Publish button").
export type PublishState = { ok?: string; error?: string };
let busy = false;

export async function publishNow(_prev: PublishState, _form: FormData): Promise<PublishState> {
  if (busy) return { error: "Já está publicando. Aguarde o resultado." }; // Req 14.5
  busy = true; // taken before the reachability check, so two quick clicks cannot both pass
  try {
    if (!(await canReachCloudflare())) return { error: "Sem Internet: publique quando houver conexão." }; // Req 14.3
    return { ok: await publish() };
  } catch (e) {
    return { error: `Erro na publicação (nada foi perdido, tente de novo): ${maskSecrets(String((e as Error)?.message ?? e))}` };
  } finally {
    busy = false;
    refreshAll(); // pending counter and item statuses
  }
}
