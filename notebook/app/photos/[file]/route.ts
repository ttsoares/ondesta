import { readFile } from "node:fs/promises";
import path from "node:path";
import { PHOTO_FILE, PHOTOS_DIR } from "@/lib/photos";

// Serves local photos to the review pages. The strict name pattern blocks path traversal.
export async function GET(_req: Request, ctx: RouteContext<"/photos/[file]">) {
  const { file } = await ctx.params;
  if (!PHOTO_FILE.test(file)) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(path.join(PHOTOS_DIR, file));
    return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
