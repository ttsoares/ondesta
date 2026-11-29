import { NextResponse } from "next/server";
import { getDb, PT_CI } from "@/lib/mongodb";
import { rejectBadToken } from "@/lib/phoneAuth";
import type { House } from "@/lib/types";

// Req 1.5: all houses, sorted by name (Portuguese order)
export async function GET(req: Request) {
  const denied = rejectBadToken(req);
  if (denied) return denied;
  const db = await getDb();
  const houses = await db
    .collection<House>("houses")
    .find({}, { projection: { name: 1 } })
    .collation(PT_CI)
    .sort({ name: 1 })
    .toArray();
  return NextResponse.json(houses);
}
