import { NextResponse } from "next/server";
import { rejectBadToken } from "@/lib/phoneAuth";

export function GET(req: Request) {
  return rejectBadToken(req) ?? NextResponse.json({ ok: true });
}
