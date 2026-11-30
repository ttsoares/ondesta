// Search (Req 7.5, 12.1). Pure, unit-tested.
// Every typed word must match the description, ignoring case and accents: exactly (contained, as in v1), or with a
// small typo at the start of a description word (edit distance 1 for 4–6 letters, 2 for 7+).

export const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const words = (s: string) => normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Levenshtein distance, stops early once it exceeds max
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...cur) > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

// typo tolerance for one query word against one description word: compare with the word's start, so "gelade"
// (typed so far) still finds "geladeira"
function close(q: string, d: string): boolean {
  if (q.length < 4) return false;
  const max = q.length >= 7 ? 2 : 1;
  for (let len = q.length - max; len <= q.length + max; len++) if (len > 0 && len <= d.length && within(q, d.slice(0, len), max)) return true;
  return false;
}

// 2 = every word found exactly, 1 = found, some with a typo, 0 = no match. Exact matches rank first (Req 12.1).
export function score(description: string, query: string): 0 | 1 | 2 {
  const qs = words(query);
  if (qs.length === 0) return 0;
  const text = normalize(description);
  const ds = words(description);
  let exact = true;
  for (const q of qs) {
    if (text.includes(q)) continue;
    if (!ds.some((d) => close(q, d))) return 0;
    exact = false;
  }
  return exact ? 2 : 1;
}

export const matches = (description: string, query: string) => score(description, query) > 0;

// AI fallback (Req 12.3): the item matches when any one related word matches. The AI often answers phrases
// ("fone de ouvido"), so they are split into words; words under 3 letters ("de", "do") would match everything.
// Exact only: the AI spells correctly, and typo tolerance here made "toca" (toca-discos) find "coçador".
export const matchesAny = (description: string, related: string[]) =>
  related.flatMap(words).some((w) => w.length >= 3 && score(description, w) === 2);
