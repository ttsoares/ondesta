
// Turns the price transcript from the speech recognizer into whole reais (Req 2.5, 2.6).
// Pure: no imports, unit-tested with `npm test` (tests/parsePrice.test.mts).
//
// Real input seen on the LG K51s (Task 0): saying "cento e vinte reais" gives "r$ 120".
// Returns null when the text is not a whole number > 0; the capture screen then clears
// the price and opens the number keypad.
export function parsePrice(text: string): number | null {
  const normalized = text.trim();

  if (!normalized) {
    return null;
  }

  // Accept:
  //   120
  //   R$ 120
  //   120 reais
  //   R$ 1.200
  //   R$ 1.200.000 reais
  //   120 reais.   (Whisper on the notebook ends sentences with a period)
  //   R$ 120,00    (zero cents only)
  //
  // Reject decimal values and any additional speech-recognition text.
  const match = normalized.match(
    /^\s*(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,00)?(?:\s*reais)?\s*[.!]?\s*$/i
  );

  if (!match) {
    return null;
  }

  // Remove Brazilian thousands separators.
  const value = Number(match[1].replace(/\./g, ""));

  // Require a positive, safe integer.
  if (!Number.isSafeInteger(value) || value <= 0) {
    return null;
  }

  return value;
}
