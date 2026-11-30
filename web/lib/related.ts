// AI fallback for search (Req 12.3–12.6, design.md "Fuzzy search"). Pure parts are unit-tested.

export const MAX_QUERY = 80;
export const MAX_WORDS = 8;

export const relatedPrompt = (query: string) =>
  [
    `Um visitante procura itens usados à venda numa casa (móveis, objetos, eletrônicos…) e digitou: "${query}".`,
    `Responda somente com um array JSON de até ${MAX_WORDS} palavras em português, minúsculas, que costumam aparecer`,
    'na descrição dos objetos que ele procura (sinônimos, tipos de objeto). Exemplo: ["cadeira","sofá"]',
  ].join("\n");

// The model's text → up to MAX_WORDS clean words; null when there is no JSON array of strings (a failed call)
export function parseRelated(text: string): string[] | null {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  let arr: unknown;
  try {
    arr = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(arr)) return null;
  const words = arr.filter((w): w is string => typeof w === "string").map((w) => w.trim().toLowerCase()).filter((w) => w.length >= 2 && w.length <= 40);
  return [...new Set(words)].slice(0, MAX_WORDS);
}
