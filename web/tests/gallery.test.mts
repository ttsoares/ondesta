import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { activeCount, applyFilters, categoriesIn, topCategories, idTime, neighbors, parseFilters, toQuery, type GalleryItem } from "../lib/gallery.ts";

// ObjectId-like ids: the first 8 hex digits are the creation time in seconds
const item = (id: string, o: Partial<GalleryItem> = {}): GalleryItem => ({
  id, description: `item ${id}`, price: 100, photos: [`${id}.jpg`], thumbs: [`${id}.webp`], category: "Outros", houseId: "h1", houseName: "Casa",
  ts: idTime(id), ...o,
});
const a = item("6b000001aaaaaaaaaaaaaaaa", { price: 50, category: "Móveis", description: "Cadeira de palha" });
const b = item("6b000002bbbbbbbbbbbbbbbb", { price: 300, category: "Arte", houseId: "h2" });
const c = item("6b000003cccccccccccccccc", { price: 120, category: "Móveis", houseId: "h2" });
const all = [a, b, c];
const f = (q: string) => parseFilters(new URLSearchParams(q));

describe("parseFilters / toQuery", () => {
  it("round-trips and drops defaults and junk (Req 11.2)", () => {
    const x = f("casa=h2&cat=Móveis,Arte&de=10&ate=abc&ordem=xyz&q=%20sofa%20");
    assert.deepEqual(x, { casa: "h2", cats: ["Móveis", "Arte"], de: 10, ate: null, ordem: "recentes", q: "sofa" });
    assert.equal(toQuery(x), "q=sofa&casa=h2&cat=M%C3%B3veis%2CArte&de=10");
    assert.equal(toQuery(f("")), "");
  });
});

describe("applyFilters", () => {
  it("no filter: everything, newest first", () => {
    assert.deepEqual(applyFilters(all, f("")).map((i) => i.id), [c.id, b.id, a.id]);
  });
  it("house, categories (any of them), price range combine (Req 11.1)", () => {
    assert.deepEqual(applyFilters(all, f("casa=h2")).map((i) => i.id), [c.id, b.id]);
    assert.deepEqual(applyFilters(all, f("cat=Móveis,Arte&de=100&ate=200")).map((i) => i.id), [c.id]);
  });
  it("sorts by price both ways", () => {
    assert.deepEqual(applyFilters(all, f("ordem=menor")).map((i) => i.price), [50, 120, 300]);
    assert.deepEqual(applyFilters(all, f("ordem=maior")).map((i) => i.price), [300, 120, 50]);
  });
  it("search uses the v1 rule (accents and case ignored)", () => {
    assert.deepEqual(applyFilters(all, f("q=PALHA")).map((i) => i.id), [a.id]);
  });
});

describe("activeCount / categoriesIn", () => {
  it("counts house, each category and the price range once", () => {
    assert.equal(activeCount(f("casa=h1&cat=A,B&de=1&ate=5&q=x&ordem=menor")), 4);
  });
  it("categories alphabetical, Outros last", () => {
    assert.deepEqual(categoriesIn([item("1", { category: "Outros" }), b, a, c]), ["Arte", "Móveis", "Outros"]);
  });
});

describe("neighbors (slideshow)", () => {
  it("prev/next follow the filtered list the visitor came from (Req 10.3)", () => {
    const list = applyFilters(all, f("cat=Móveis")); // c, a
    assert.deepEqual(neighbors(list, c.id), { pos: 0, total: 2, prev: null, next: a });
    assert.deepEqual(neighbors(list, a.id), { pos: 1, total: 2, prev: c, next: null });
  });
  it("an item outside the list stands alone", () => {
    assert.equal(neighbors(applyFilters(all, f("cat=Móveis")), b.id), null);
  });
});

describe("search in the gallery (Req 12)", () => {
  const chair = item("6b000004dddddddddddddddd", { description: "Cadeira velha" });
  const typo = item("6b000005eeeeeeeeeeeeeeee", { description: "Cadera de praia" }); // newer, but a typo match
  it("exact matches first, then typo matches", () => {
    assert.deepEqual(applyFilters([typo, chair], f("q=cadeira")).map((i) => i.id), [chair.id, typo.id]);
  });
  it("related words replace the query and still respect the other filters", () => {
    assert.deepEqual(applyFilters(all, f("q=algo pra sentar&casa=h1"), ["cadeira", "sofá"]).map((i) => i.id), [a.id]);
    assert.deepEqual(applyFilters(all, f("q=algo pra sentar&casa=h2"), ["cadeira"]), []);
  });
});

describe("topCategories", () => {
  it("keeps the n most used, ties alphabetical", () => {
    const list = [item("1", { category: "Móveis" }), item("2", { category: "Móveis" }), item("3", { category: "Arte" }), item("4", { category: "Cozinha" }), item("5", { category: "Outros" })];
    assert.deepEqual([...topCategories(list, 2)], ["Móveis", "Arte"]);
    assert.equal(topCategories(list, 10).size, 4);
  });
});
