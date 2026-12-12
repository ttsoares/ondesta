// Publish: sync every pending change to Cloudflare R2 (design.md "Publish", Req 6). Used by `npm run publish`
// (scripts/publish.mts) and by the "Publicar" button (app/actions.ts, Req 14).
// Order matters: photos before catalog, catalog before marking published, purge last,
// so the website never points at a missing photo and a crash leaves changes pending for a re-run.
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectsCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { ObjectId, type AnyBulkWriteOperation } from "mongodb";
import { FALLBACK, needsCategory } from "./categories.ts";
import { backup } from "./backup.ts";
import { brightened, thumbKey, thumbnail } from "./brighten.ts";
import { classify } from "./classify.ts";
import { DB_NAME, getDb } from "./mongodb.ts";
import { PHOTOS_DIR } from "./photos.ts";
import { planPublish } from "./planPublish.ts";
import { publishBucket } from "./publishTarget.ts";
import type { House, Item } from "./types.ts";

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Falta ${k} em notebook/.env.local`);
  return v;
};
const secrets = () => ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "OPENROUTER_API_KEY"].map((k) => process.env[k]).filter(Boolean) as string[];
export const maskSecrets = (s: string) => secrets().reduce((t, x) => t.split(x).join("***"), s);

const endpoint = () => `https://${need("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;

// Req 14.3: any HTTP answer from R2 means online; a network error or 4 s without an answer means no Internet
export async function canReachCloudflare(): Promise<boolean> {
  try {
    await fetch(endpoint(), { method: "HEAD", signal: AbortSignal.timeout(4000) });
    return true;
  } catch {
    return false;
  }
}

// Returns the result line (Req 6.2) or "Nada a publicar", plus the backup outcome; throws on failure (changes stay
// pending). The backup runs even when there is nothing to publish, so "Publicar" is also the "back up now" button.
export const publish = async (): Promise<string> => (await syncR2()) + (await backup());

async function syncR2(): Promise<string> {
  const started = new Date(); // becomes meta.lastPublishedAt: a house edited during the run stays pending
  const db = await getDb();
  const itemsCol = db.collection<Item>("items");
  const metaCol = db.collection<{ _id: string; lastPublishedAt: Date | null }>("meta");

  // 1. load + plan
  const [items, houses, meta] = await Promise.all([
    itemsCol.find().toArray(),
    db.collection<House>("houses").find().toArray(),
    metaCol.findOne({ _id: "publish" }),
  ]);

  // 1b. categories (Req 11.5–11.7): AI for items never classified or whose last try failed; never the owner's.
  // Written without touching updatedAt, so a category alone does not make an item "updated".
  const toClassify = items.filter(needsCategory);
  let categorized = 0;
  if (toClassify.length) {
    const got = await classify(toClassify.map((i) => ({ id: i._id.toHexString(), description: i.description })));
    const catOps: AnyBulkWriteOperation<Item>[] = [];
    for (const i of toClassify) {
      const answer = got[i._id.toHexString()];
      const set = answer ? { category: answer, categoryBy: "ai" as const } : { category: FALLBACK, categoryBy: null };
      if (set.category === i.category && set.categoryBy === (i.categoryBy ?? null)) continue;
      if (answer) categorized++;
      Object.assign(i, set); // the plan below sees the new category
      catOps.push({ updateOne: { filter: { _id: i._id, categoryBy: { $ne: "owner" } }, update: { $set: set } } });
    }
    if (catOps.length) await itemsCol.bulkWrite(catOps);
  }

  const plan = planPublish(
    items.map((i) => ({ ...i, id: i._id.toHexString(), houseId: i.houseId.toHexString() })),
    houses.map((h) => ({ ...h, id: h._id.toHexString() })),
    meta?.lastPublishedAt ?? null,
  );
  if (!plan.pending && categorized === 0) return "Nada a publicar"; // new categories alone rewrite the catalog

  // Req 14.6: the sample database can never reach the public bucket
  const Bucket = publishBucket(DB_NAME, process.env.R2_BUCKET);
  if (!Bucket) throw new Error("Falta R2_BUCKET em notebook/.env.local");
  const s3 = new S3Client({
    region: "auto",
    endpoint: endpoint(),
    credentials: { accessKeyId: need("R2_ACCESS_KEY_ID"), secretAccessKey: need("R2_SECRET_ACCESS_KEY") },
    // R2 does not accept every checksum the newer AWS SDKs send by default
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const exists = (Key: string) =>
    s3.send(new HeadObjectCommand({ Bucket, Key })).then(
      () => true,
      (e) => (e?.$metadata?.httpStatusCode === 404 ? false : Promise.reject(e)),
    );
  const putJson = (Key: string, data: unknown) =>
    s3.send(new PutObjectCommand({ Bucket, Key, Body: JSON.stringify(data), ContentType: "application/json; charset=utf-8", CacheControl: "public, max-age=60" }));

  // 2. photos of new items, each with its small copy (a key already there is skipped, so a re-run after a failure
  //    is cheap and fills in a missing copy)
  let uploaded = 0;
  const immutable = "public, max-age=31536000, immutable";
  for (const f of plan.uploadPhotos) {
    const Key = `photos/${f}`;
    const [hasPhoto, hasThumb] = await Promise.all([exists(Key), exists(thumbKey(f))]);
    if (hasPhoto && hasThumb) continue;
    const Body = await brightened(await readFile(path.join(PHOTOS_DIR, f)));
    if (!hasPhoto) {
      await s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: "image/jpeg", CacheControl: immutable }));
      uploaded++;
    }
    if (!hasThumb) await s3.send(new PutObjectCommand({ Bucket, Key: thumbKey(f), Body: await thumbnail(Body), ContentType: "image/webp", CacheControl: immutable }));
  }

  // 3. whole catalog, houses.json last (it is the entry point the website reads first)
  // shortcut: a house deleted from the DB (no button for it) keeps its last house-<id>.json; publish it with items: [] first if houses become deletable
  for (const f of plan.houseFiles) await putJson(`catalog/house-${f.house.id}.json`, f);
  await putJson("catalog/houses.json", plan.houses);

  // 4. mark published with the updatedAt read in step 1: an edit made meanwhile stays pending
  const ops: AnyBulkWriteOperation<Item>[] = plan.markPublished.map(({ id, updatedAt }) => ({
    updateOne: {
      filter: { _id: new ObjectId(id), status: { $in: ["draft", "published"] } }, // not one removed meanwhile
      update: { $set: { status: "published", publishedAt: updatedAt } },
    },
  }));
  if (ops.length) await itemsCol.bulkWrite(ops);
  await metaCol.updateOne({ _id: "publish" }, { $set: { lastPublishedAt: started } }, { upsert: true });

  // 5. removed items: R2 photos, then DB docs, then local files
  const Objects = plan.purge.flatMap((p) => p.photos.flatMap((f) => [{ Key: `photos/${f}` }, { Key: thumbKey(f) }]));
  // shortcut: one DeleteObjects call takes ≤1000 keys (500 photos with their copies); batch it if a publish ever removes more
  if (Objects.length) {
    const res = await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }));
    if (res.Errors?.length) throw new Error(`R2 não apagou ${res.Errors.length} foto(s): ${res.Errors[0].Message}`);
  }
  if (plan.purge.length) {
    await itemsCol.deleteMany({ _id: { $in: plan.purge.map((p) => new ObjectId(p.id)) }, status: "removed" });
    await Promise.all(plan.purge.flatMap((p) => p.photos.map((f) => rm(path.join(PHOTOS_DIR, f), { force: true }))));
  }

  // 6. Req 6.2
  const c = plan.counts;
  return (
    `Publicado em ${Bucket}: ${c.added} item(ns) novo(s), ${c.updated} atualizado(s), ${c.removed} removido(s); ` +
    `fotos: ${uploaded} enviada(s), ${Objects.length} apagada(s); categorias: ${categorized} definida(s) pela IA.`
  );
}
