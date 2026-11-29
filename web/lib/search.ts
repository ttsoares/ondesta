// Req 7.5: every typed word must appear in the description, ignoring case and accents. Pure, unit-tested.

export const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function matches(description: string, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const text = normalize(description);
  return words.every((w) => text.includes(w));
}
