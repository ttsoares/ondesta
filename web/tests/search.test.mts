// Run with: npm test   (Node >= 22.18 runs TypeScript directly)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { matches, normalize } from "../lib/search.ts";

describe("normalize", () => {
  it("removes accents and case", () => {
    assert.equal(normalize("Sofá de Couro AÇÃO"), "sofa de couro acao");
  });
});

describe("matches", () => {
  it("ignores case and accents both ways (Req 7.5)", () => {
    assert.equal(matches("Sofá de couro", "sofa"), true);
    assert.equal(matches("Sofa de couro", "sofá"), true);
    assert.equal(matches("Cadeira de palha", "CADEIRA"), true);
  });
  it("needs every word, in any order", () => {
    assert.equal(matches("Cadeira de madeira com assento de palha", "palha madeira"), true);
    assert.equal(matches("Cadeira de madeira", "cadeira ferro"), false);
  });
  it("matches inside words (prefix search while typing)", () => {
    assert.equal(matches("Geladeira Brastemp", "gela"), true);
  });
  it("empty or blank query matches nothing", () => {
    assert.equal(matches("Mesa", ""), false);
    assert.equal(matches("Mesa", "   "), false);
  });
});
