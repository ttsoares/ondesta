// Run with: npm test   (Node >= 22.18 runs TypeScript directly)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateItem, DESCRIPTION_MAX } from "../lib/validateItem.ts";

describe("validateItem", () => {
  it("accepts a trimmed description and a whole price", () => {
    assert.deepEqual(validateItem({ description: "  cadeira de palha ", price: "120" }), {
      ok: true,
      value: { description: "cadeira de palha", price: 120 },
    });
    assert.equal(validateItem({ description: "x", price: 35 }).ok, true);
  });

  it("refuses empty or too long descriptions", () => {
    for (const description of ["", "   ", undefined, 42]) assert.equal(validateItem({ description, price: 1 }).ok, false);
    assert.equal(validateItem({ description: "a".repeat(DESCRIPTION_MAX), price: 1 }).ok, true);
    assert.equal(validateItem({ description: "a".repeat(DESCRIPTION_MAX + 1), price: 1 }).ok, false);
  });

  it("refuses prices that are not integers > 0", () => {
    for (const price of ["0", "-5", "12.5", "1e3", " 7", "0x10", "", "abc", 0, -1, 1.5, NaN, Infinity, null, undefined, "99999999999999999999"])
      assert.equal(validateItem({ description: "x", price }).ok, false, `price ${JSON.stringify(price)}`);
  });

  it("returns the Portuguese message", () => {
    assert.deepEqual(validateItem({ description: "x", price: "0" }), {
      ok: false,
      error: "Preço deve ser um número inteiro maior que zero.",
    });
  });
});
