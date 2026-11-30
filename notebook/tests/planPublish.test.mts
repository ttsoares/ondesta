import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { planPublish, type PlanHouse, type PlanItem } from "../lib/planPublish.ts";

const t = (min: number) => new Date(Date.UTC(2026, 10, 29, 12, min));
const house = (id: string, name: string, updatedAt = t(0)): PlanHouse => ({ id, name, description: `desc ${name}`, updatedAt });
const item = (id: string, houseId: string, o: Partial<PlanItem> = {}): PlanItem => ({
  id, houseId, description: `item ${id}`, price: 10, photos: [`${id}-0.jpg`],
  status: "draft", createdAt: t(1), updatedAt: t(1), publishedAt: null, ...o,
});
const published = (id: string, houseId: string, o: Partial<PlanItem> = {}) =>
  item(id, houseId, { status: "published", publishedAt: t(5), updatedAt: t(5), ...o });

describe("planPublish", () => {
  it("nothing pending → pending false (Nada a publicar)", () => {
    const p = planPublish([published("a", "h1")], [house("h1", "Casa")], t(10));
    assert.equal(p.pending, false);
    assert.deepEqual(p.counts, { added: 0, updated: 0, removed: 0, photosUploaded: 0, photosDeleted: 0 });
  });

  it("first publish: drafts are added, their photos uploaded, all marked published", () => {
    const a = item("a", "h1", { photos: ["a-0.jpg", "a-1.jpg"] });
    const p = planPublish([a], [house("h1", "Casa")], null);
    assert.equal(p.pending, true);
    assert.deepEqual(p.uploadPhotos, ["a-0.jpg", "a-1.jpg"]);
    assert.deepEqual(p.markPublished, [{ id: "a", updatedAt: t(1) }]);
    assert.deepEqual(p.counts, { added: 1, updated: 0, removed: 0, photosUploaded: 2, photosDeleted: 0 });
  });

  it("edited published item: updated, no photo upload, publishedAt := updatedAt read now", () => {
    const p = planPublish([published("a", "h1", { updatedAt: t(8) })], [house("h1", "Casa")], t(5));
    assert.deepEqual(p.uploadPhotos, []);
    assert.deepEqual(p.markPublished, [{ id: "a", updatedAt: t(8) }]);
    assert.equal(p.counts.updated, 1);
  });

  it("removed item: purged with its photos and left out of the catalog", () => {
    const r = published("r", "h1", { status: "removed", photos: ["r-0.jpg", "r-1.jpg"], updatedAt: t(8) });
    const p = planPublish([published("a", "h1"), r], [house("h1", "Casa")], t(5));
    assert.deepEqual(p.purge, [{ id: "r", photos: ["r-0.jpg", "r-1.jpg"] }]);
    assert.deepEqual(p.houseFiles[0].items.map((i) => i.id), ["a"]);
    assert.equal(p.counts.photosDeleted, 2);
  });

  it("house whose last item is removed: its file is rewritten with no items, so /casa/<id> stops showing them", () => {
    const r = published("r", "h1", { status: "removed", updatedAt: t(8) });
    const p = planPublish([r, item("a", "h2")], [house("h1", "Vendida"), house("h2", "Casa")], t(5));
    assert.deepEqual(p.houseFiles.find((f) => f.house.id === "h1")?.items, []);
    assert.deepEqual(p.houses.map((h) => h.id), ["h2"]);
  });

  it("only houses with visible items appear; sorted by name in Portuguese order (Req 6.7)", () => {
    const houses = [house("h1", "Sítio"), house("h2", "Casa vazia"), house("h3", "Árvore")];
    const p = planPublish([item("a", "h1"), item("b", "h3")], houses, null);
    assert.deepEqual(p.houses.map((h) => h.name), ["Árvore", "Sítio"]);
    assert.deepEqual(p.houseFiles.map((f) => [f.house.id, f.items.length]), [["h3", 1], ["h2", 0], ["h1", 1]]);
  });

  it("house file lists items newest first; cover is the newest item's first photo", () => {
    const old = published("old", "h1", { createdAt: t(0) });
    const neu = item("new", "h1", { createdAt: t(9), photos: ["new-0.jpg", "new-1.jpg"] });
    const p = planPublish([old, neu], [house("h1", "Casa")], t(5));
    assert.deepEqual(p.houseFiles[0].items.map((i) => i.id), ["new", "old"]);
    assert.deepEqual(p.houses[0], { id: "h1", name: "Casa", description: "desc Casa", itemCount: 2, coverPhoto: "new-0.jpg" });
  });

  it("a house edit alone is pending and rebuilds the catalog", () => {
    const p = planPublish([published("a", "h1")], [house("h1", "Casa", t(9))], t(5));
    assert.equal(p.pending, true);
    assert.equal(p.houseFiles.length, 1);
    assert.deepEqual(p.markPublished, []);
  });

  it("catalog items carry only public fields", () => {
    const p = planPublish([item("a", "h1", { price: 1200, category: "Móveis" }), item("b", "h1")], [house("h1", "Casa")], null);
    assert.deepEqual(p.houseFiles[0].items.find((i) => i.id === "a"), { id: "a", description: "item a", price: 1200, photos: ["a-0.jpg"], category: "Móveis" });
    assert.equal(p.houseFiles[0].items.find((i) => i.id === "b")?.category, "Outros"); // not classified yet
  });
});
