// Run with: npm test   (Node >= 22.18 runs TypeScript directly)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { matches, matchesAny, normalize, score } from "../lib/search.ts";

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

describe("typo tolerance (Req 12.1)", () => {
  it("finds words with a small typo", () => {
    assert.equal(matches("Cadeira de palha", "cadera"), true);
    assert.equal(matches("Geladeira Brastemp", "geladera"), true);
    assert.equal(matches("Luminária LED", "luminaira"), true);
    assert.equal(matches("Fone sem fio", "fone sen fio"), false); // 3-letter words must be exact
  });
  it("does not stretch too far", () => {
    assert.equal(matches("Cadeira de palha", "panela"), false);
    assert.equal(matches("Mesa de jantar", "masa"), true); // 4 letters: 1 typo allowed
    assert.equal(matches("Mesa de jantar", "musa"), true);
    assert.equal(matches("Mesa de jantar", "rosa"), false); // 2 typos
  });
  it("exact matches score above typo matches", () => {
    assert.equal(score("Cadeira de palha", "cadeira"), 2);
    assert.equal(score("Cadeira de palha", "cadera"), 1);
    assert.equal(score("Cadeira de palha", "sofa"), 0);
  });
  it("related words: any one of them is enough (Req 12.3)", () => {
    assert.equal(matchesAny("Poltrona de couro", ["cadeira", "sofá", "poltrona"]), true);
    assert.equal(matchesAny("Luminária", ["cadeira", "sofá"]), false);
    // the AI often answers phrases: any word of 3+ letters of any phrase is enough; "de" alone matches nothing
    assert.equal(matchesAny("fone sem fio", ["aparelho de som", "fone de ouvido"]), true);
    assert.equal(matchesAny("mesa de jantar", ["caixa de som"]), false);
    assert.equal(matchesAny("Coçador de costas", ["toca-discos"]), false); // no typo tolerance for AI words
  });
});
