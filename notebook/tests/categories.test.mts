import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildPrompt, needsCategory, parseAnswer } from "../lib/categories.ts";

describe("needsCategory", () => {
  it("never classified or failed before → yes; set by AI or owner → no; removed → no (Req 11.6, 11.7)", () => {
    assert.equal(needsCategory({ status: "draft" }), true);
    assert.equal(needsCategory({ status: "published", categoryBy: null }), true);
    assert.equal(needsCategory({ status: "published", categoryBy: "ai" }), false);
    assert.equal(needsCategory({ status: "draft", categoryBy: "owner" }), false);
    assert.equal(needsCategory({ status: "removed", categoryBy: null }), false);
  });
});

describe("parseAnswer", () => {
  it("reads a JSON object inside a ```json fence", () => {
    const text = 'Aqui está:\n```json\n{"a": "Móveis", "b": "Iluminação"}\n```';
    assert.deepEqual(parseAnswer(text, ["a", "b"]), { a: "Móveis", b: "Iluminação" });
  });
  it("a name outside the list or a skipped id becomes Outros", () => {
    assert.deepEqual(parseAnswer('{"a": "Animais de estimação"}', ["a", "b"]), { a: "Outros", b: "Outros" });
  });
  it("no usable JSON → null (counts as a failed call, retried next publish)", () => {
    assert.equal(parseAnswer("Desculpe, não posso ajudar.", ["a"]), null);
    assert.equal(parseAnswer("{não é json}", ["a"]), null);
    assert.equal(parseAnswer('["Móveis"]', ["a"]), null);
  });
});

describe("buildPrompt", () => {
  it("lists every category and every item on one line each", () => {
    const p = buildPrompt([{ id: "a", description: "Cadeira\nde palha" }]);
    assert.match(p, /Cama e banho/);
    assert.match(p, /^a: Cadeira de palha$/m);
  });
});
