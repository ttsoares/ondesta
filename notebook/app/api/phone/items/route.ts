import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { rejectBadToken } from "@/lib/phoneAuth";
import { isJpeg, MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTOS_DIR, photoName } from "@/lib/photos";
import type { House, Item } from "@/lib/types";
import { validateItem } from "@/lib/validateItem";

const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

// Req 3: multipart item from the phone → photos on disk + draft item in MongoDB
export async function POST(req: Request) {
  const denied = rejectBadToken(req);
  if (denied) return denied;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return bad("Envio inválido: esperado multipart/form-data.");
  }

  const v = validateItem({ description: form.get("description"), price: form.get("price") });
  if (!v.ok) return bad(v.error);

  const files = [...form.values()].filter((f): f is File => f instanceof File);
  if (files.length === 0 || files.length > MAX_PHOTOS) return bad(`Envie de 1 a ${MAX_PHOTOS} fotos.`);
  const photos: Uint8Array[] = [];
  for (const f of files) {
    if (f.size > MAX_PHOTO_BYTES) return bad("Foto grande demais (máximo 10 MB).");
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (!isJpeg(bytes)) return bad("As fotos devem ser JPEG.");
    photos.push(bytes);
  }

  const houseIdRaw = String(form.get("houseId") ?? "");
  const db = await getDb();
  const houseId = ObjectId.isValid(houseIdRaw) ? new ObjectId(houseIdRaw) : null;
  if (!houseId || !(await db.collection<House>("houses").findOne({ _id: houseId }, { projection: { _id: 1 } })))
    return bad("Casa desconhecida.");

  const _id = new ObjectId();
  const names = photos.map((_, n) => photoName(_id.toHexString(), n));
  const written: string[] = []; // every path that may exist on disk, for cleanup (Req 3.4)
  try {
    await mkdir(PHOTOS_DIR, { recursive: true });
    for (const [n, bytes] of photos.entries()) {
      const final = path.join(PHOTOS_DIR, names[n]);
      const tmp = `${final}.tmp`;
      written.push(tmp, final);
      await writeFile(tmp, bytes);
      await rename(tmp, final);
    }
    const now = new Date();
    await db.collection<Item>("items").insertOne({
      _id,
      houseId,
      description: v.value.description,
      price: v.value.price,
      photos: names,
      status: "draft",
      createdAt: now,
      updatedAt: now,
      publishedAt: null,
    });
  } catch (err) {
    await Promise.all(written.map((p) => rm(p, { force: true })));
    console.error("Saving item failed, photos removed:", err);
    return NextResponse.json({ error: "Erro ao salvar o item no notebook." }, { status: 500 });
  }

  return NextResponse.json({ _id }, { status: 201 });
}
