// Req 11.5–11.7 (design.md "Categories"). Pure: unit-tested; the OpenRouter call lives in lib/classify.ts.

export const CATEGORIES = [
  // alphabetical, "Outros" last (filter order on the website); owner's list from categorias.txt merged 2026-11-30
  "Arte",
  "Brinquedos",
  "Cama e banho",
  "Colecionável",
  "Cozinha",
  "Decoração",
  "Eletrodomésticos",
  "Eletrônicos",
  "Esporte e lazer",
  "Ferramentas",
  "Iluminação",
  "Instrumentos musicais",
  "Jardim",
  "Livros e mídia",
  "Móveis",
  "Roupas e acessórios",
  "Utensílios domésticos",
  "Outros",
] as const;
export type Category = (typeof CATEGORIES)[number];
export const FALLBACK: Category = "Outros";

// categoryBy: "owner" = set on the notebook, never touched by the AI; "ai" = the model answered;
// null = never classified, or the model failed (category "Outros" meanwhile) → try again on the next publish
export type CategoryBy = "ai" | "owner" | null;

export const needsCategory = (i: { status: string; categoryBy?: CategoryBy }) =>
  i.status !== "removed" && (i.categoryBy ?? null) === null;

export const isCategory = (s: unknown): s is Category => typeof s === "string" && (CATEGORIES as readonly string[]).includes(s);

export function buildPrompt(items: { id: string; description: string }[]): string {
  return [
    "Classifique cada item à venda (objetos usados de uma casa) em UMA destas categorias:",
    CATEGORIES.join("; ") + ".",
    'Responda somente com um objeto JSON {"<id>": "<categoria>"}, uma entrada por item, usando exatamente os nomes acima.',
    "Itens:",
    ...items.map((i) => `${i.id}: ${i.description.replace(/\s+/g, " ").slice(0, 300)}`),
  ].join("\n");
}

// The model's text → a category for every asked id. Tolerates ```json fences and text around the object.
// Returns null when there is no usable JSON object at all (the call counts as failed).
export function parseAnswer(text: string, ids: string[]): Record<string, Category> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj: unknown;
  try {
    obj = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return null;
  const answer = obj as Record<string, unknown>;
  // an id the model skipped or a name outside the list becomes "Outros" (still an AI answer)
  return Object.fromEntries(ids.map((id) => [id, isCategory(answer[id]) ? answer[id] : FALLBACK]));
}
