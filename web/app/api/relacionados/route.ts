import { unstable_cache } from "next/cache";
import { MAX_QUERY, parseRelated, relatedPrompt } from "@/lib/related";
import { normalize } from "@/lib/search";

// GET /api/relacionados?q=… → ["cadeira", "sofá", …] (Req 12.3). Only the visitor's query is sent (Req 12.4).
// Any failure, a timeout (8 s, Req 12.5) or a 429 answers [] and is NOT cached, so the next visitor tries again.

async function call(models: string[], key: string, query: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    cache: "no-store", // cached below, by query, only when the answer is good
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "OndEsta" },
    body: JSON.stringify({
      // several models: OpenRouter falls back to the next one when a free model is down or rate-limited
      ...(models.length > 1 ? { models } : { model: models[0] }),
      temperature: 0,
      max_tokens: 200,
      // "thinking" models (qwen3.7-flash, nemotron) spend the whole budget reasoning and return empty content
      reasoning: { enabled: false },
      messages: [{ role: "user", content: relatedPrompt(query) }],
    }),
    signal,
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "";
  const words = parseRelated(text);
  if (!words || words.length === 0) throw new Error(`resposta sem palavras: ${JSON.stringify(text.slice(0, 80))}`);
  return words;
}

async function ask(query: string): Promise<string[]> {
  const key = process.env.OPENROUTER_API_KEY;
  const models = (process.env.OPENROUTER_MODEL ?? "").split(",").map((m) => m.trim()).filter(Boolean);
  if (!key || models.length === 0) throw new Error("OpenRouter não configurado");
  const signal = AbortSignal.timeout(8000); // one budget for both tries (Req 12.5)
  try {
    return await call(models, key, query, signal);
  } catch (e) {
    // a free model sometimes answers without the list; OpenRouter only falls back on errors, so retry once
    if (models.length < 2 || signal.aborted) throw e;
    return call(models.slice(1), key, query, signal);
  }
}

// Req 12.6: one answer per normalized query, kept 7 days, across deployments
const cached = unstable_cache(ask, ["relacionados-v1"], { revalidate: 7 * 24 * 3600 });

export async function GET(request: Request) {
  // Each new query is a paid OpenRouter call: answer only OndEsta's own pages. Browsers set Sec-Fetch-Site
  // themselves (pages cannot change it), so other sites cannot use this route; a script can fake it, so the
  // real cap is the credit limit on the OpenRouter key (security review, 2026-11-30).
  // shortcut: no per-IP rate limit (needs a shared store on Vercel); add one if the OpenRouter bill shows abuse
  if (request.headers.get("sec-fetch-site") !== "same-origin") return Response.json([], { status: 403 });
  const raw = new URL(request.url).searchParams.get("q") ?? "";
  const query = normalize(raw).replace(/\s+/g, " ").trim().slice(0, MAX_QUERY);
  if (query.length < 2) return Response.json([]);
  try {
    return Response.json(await cached(query));
  } catch (e) {
    console.warn(`relacionados: "${query}" sem resposta (${(e as Error).message})`);
    return Response.json([]);
  }
}
