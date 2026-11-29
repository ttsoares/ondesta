import { MongoClient, type Db } from "mongodb";

// Pattern from WhereIsIt app/lib/mongodb.ts. MONGODB_DB lets tests use a separate database.
const uri = process.env.MONGODB_URI || "mongodb://localhost:27017";
export const DB_NAME = process.env.MONGODB_DB || "ondesta";
const client = new MongoClient(uri);

// Case- and accent-insensitive: "Casa Azul" == "casa azul" == "Casa Azúl"
export const PT_CI = { locale: "pt", strength: 1 } as const;

let ready: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  ready ??= (async () => {
    await client.connect();
    const db = client.db(DB_NAME);
    await ensureSchema(db);
    return db;
  })().catch((err) => {
    ready = null; // retry on next request (e.g. mongod was not running yet)
    throw err;
  });
  return ready;
}

async function ensureSchema(db: Db) {
  // createIndex is a no-op when the same index already exists
  await db.collection("houses").createIndex({ name: 1 }, { unique: true, collation: PT_CI });
  await db.collection("items").createIndex({ houseId: 1, createdAt: -1 });
  await db.collection("items").createIndex({ status: 1 });
  await db
    .collection<{ _id: string; lastPublishedAt: Date | null }>("meta")
    .updateOne({ _id: "publish" }, { $setOnInsert: { lastPublishedAt: null } }, { upsert: true });
}

// For scripts (publish): lets the process exit
export const closeDb = () => client.close();
