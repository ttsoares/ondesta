import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseRelated, relatedPrompt } from "../lib/related.ts";

describe("parseRelated", () => {
  it("reads the JSON array, lowercases, drops junk and duplicates, keeps at most 8", () => {
    const text = 'Claro! ```json\n["Cadeira","sofá","sofá",3,"x","poltrona","banco","puff","banqueta","tamborete","assento","pufe"]\n```';
    assert.deepEqual(parseRelated(text), ["cadeira", "sofá", "poltrona", "banco", "puff", "banqueta", "tamborete", "assento"]);
  });
  it("no array → null (a failed call, not cached)", () => {
    assert.equal(parseRelated("Não sei."), null);
    assert.equal(parseRelated('{"a": 1}'), null);
  });
});

describe("relatedPrompt", () => {
  it("sends only the visitor's query (Req 12.4)", () => {
    assert.match(relatedPrompt("algo pra sentar"), /"algo pra sentar"/);
  });
});
