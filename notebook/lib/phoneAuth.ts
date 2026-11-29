import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const sha = (s: string) => createHash("sha256").update(s).digest();

// Returns a 401 response when the Bearer token is missing or wrong, null when it is fine.
// Hashing first gives equal-length buffers, so timingSafeEqual also hides the token length.
export function rejectBadToken(req: Request): NextResponse | null {
  const expected = process.env.PHONE_TOKEN;
  if (!expected) console.error("PHONE_TOKEN is not set in .env.local: every phone request is refused");
  const given = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? "";
  if (expected && given && timingSafeEqual(sha(given), sha(expected))) return null;
  return NextResponse.json({ error: "Token inválido" }, { status: 401 });
}
