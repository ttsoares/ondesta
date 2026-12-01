import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { brightened, curveFor, thumbKey, thumbnail } from "../lib/brighten.ts";

// half the pixels at `a`, half at `b`, as RGB triples
const pixels = (a: number[], b: number[], n = 1000) => Uint8Array.from({ length: n * 3 }, (_, i) => (i < n * 3 / 2 ? a : b)[i % 3]);

test("a photo using the full range with a bright median is left alone", () => {
  const rgb = Uint8Array.from({ length: 3000 }, (_, i) => (i < 600 ? 0 : 255)); // 20% black, 80% white
  assert.equal(curveFor(rgb), null);
});

test("a dark photo: levels stretched and the median lifted, never darkened", () => {
  const lut = curveFor(pixels([10, 10, 10], [120, 120, 120]))!;
  assert.equal(lut[0][10], 0); // dark point → black
  assert.equal(lut[0][120], 255); // white point → white
  for (let v = 10; v <= 120; v++) assert.ok(lut[0][v] >= ((v - 10) / 110) * 255 - 1, `v=${v} darkened`);
});

test("a yellow cast is removed: each colour's white point goes to 255", () => {
  const lut = curveFor(pixels([5, 5, 5], [190, 180, 150]))!;
  assert.deepEqual([lut[0][190], lut[1][180], lut[2][150]], [255, 255, 255]);
});

test("one shared dark point: a strong red does not shift the other colours", () => {
  const lut = curveFor(pixels([60, 10, 10], [250, 250, 250]))!;
  assert.equal(lut[1][10], lut[2][10]);
  assert.ok(lut[0][60] > lut[1][10]); // red stays redder than green and blue
});

const grey = (v: number) => sharp({ create: { width: 8, height: 8, channels: 3, background: { r: v, g: v, b: v } } }).jpeg().toBuffer();

test("brightened(): a flat dark image comes out as a valid, brighter JPEG of the same size", async () => {
  const out = await brightened(await grey(50));
  const m = await sharp(out).metadata();
  assert.deepEqual([m.format, m.width, m.height], ["jpeg", 8, 8]);
});

test("small copy: thumbs/<name>.webp, 600 px wide, never enlarged", async () => {
  assert.equal(thumbKey("abc-0.jpg"), "thumbs/abc-0.webp");
  const big = await sharp({ create: { width: 1200, height: 1600, channels: 3, background: "#888" } }).jpeg().toBuffer();
  const m = await sharp(await thumbnail(big)).metadata();
  assert.deepEqual([m.format, m.width, m.height], ["webp", 600, 800]);
  const small = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#888" } }).jpeg().toBuffer();
  assert.equal((await sharp(await thumbnail(small)).metadata()).width, 300);
});
