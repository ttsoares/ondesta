"use server";

import { MongoServerError, ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/mongodb";
import type { House } from "@/lib/types";

export type FormState = { error?: string; ok?: boolean };

const NAME_MAX = 100;
const DESCRIPTION_MAX = 2000;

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
  revalidatePath("/");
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
  revalidatePath("/");
  revalidatePath(`/houses/${id}`);
  return { ok: true };
}
