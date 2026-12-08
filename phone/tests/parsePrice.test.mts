// Run with: npm test   (Node >= 22.18 runs TypeScript directly)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePrice } from "../lib/parsePrice.ts";

const cases: [string, number | null][] = [
  // seen on the device (Task 0)
  ["r$ 120", 120],
  // currency sign and the word "reais", any case, any spacing
  ["R$ 120", 120],
  ["R$120", 120],
  ["120 reais", 120],
  ["120 Reais", 120],
  ["  35  ", 35],
  // thousand separators (pt-BR uses dots)
  ["R$ 1.200", 1200],
  ["r$ 2.500 reais", 2500],
  ["R$ 1.200.000", 1200000],
  // Whisper on the notebook (2026-12-08): final period, zero cents
  ["120 reais.", 120],
  ["R$ 120.", 120],
  ["R$ 120,00", 120],
  ["R$ 1.200,00 reais.", 1200],
  // not a whole number of reais > 0 → null (keypad opens)
  ["", null],
  ["cento e vinte", null],
  ["R$ 0", null],
  ["r$ 12,50", null],
  ["12.5", null],
  ["1.20", null],
  ["-5", null],
  ["R$ 120 e 50 centavos", null],
  ["Cento e vinte reais.", null],
  ["Preço 120 reais.", null],
  ["120..", null],
];

describe("parsePrice", () => {
  for (const [text, expected] of cases)
    it(`${JSON.stringify(text)} → ${expected}`, () => assert.equal(parsePrice(text), expected));
});
