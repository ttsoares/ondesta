// OpenRouter call for categories (design.md "Categories"). Any failure returns null: publish must never stop
// because of the AI (Req 11.7). Env: OPENROUTER_API_KEY, OPENROUTER_MODEL (a free model).
import { buildPrompt, parseAnswer, type Category } from "./categories.ts";

const BATCH = 20;

async function ask(items: { id: string; description: string }[]): Promise<Record<string, Category> | null> {
  const key = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL;
  if (!key || !model) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "OndEsta" },
      // reasoning off: "thinking" models (qwen3.7-flash, nemotron) are much slower and can end with empty content
      body: JSON.stringify({ model, temperature: 0, reasoning: { enabled: false }, messages: [{ role: "user", content: buildPrompt(items) }] }),
      signal: AbortSignal.timeout(60_000), // free models can be slow
    });
    if (!res.ok) {
      console.warn(`Categorias: OpenRouter respondeu ${res.status}; itens ficam em "Outros" e serão tentados de novo.`);
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return parseAnswer(data.choices?.[0]?.message?.content ?? "", items.map((i) => i.id));
  } catch (e) {
    console.warn(`Categorias: OpenRouter indisponível (${(e as Error).name}); itens ficam em "Outros" e serão tentados de novo.`);
    return null;
  }
}

// id → category for each item the model answered; ids of failed batches are missing from the result
export async function classify(items: { id: string; description: string }[]): Promise<Record<string, Category>> {
  const out: Record<string, Category> = {};
  for (let i = 0; i < items.length; i += BATCH) Object.assign(out, await ask(items.slice(i, i + BATCH)));
  return out;
}
