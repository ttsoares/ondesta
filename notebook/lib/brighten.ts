// Photo enhancement on the copy sent to R2; the notebook keeps the original (owner's choice, 2026-12-01).
// Recipe measured from the owner's own hand edit of "Cooler Arduino": levels (dark point → 0, each colour's
// white point → 255, which also removes the yellow cast of indoor light), then one gamma that lifts the median.
// Tried and dropped: CLAHE (halos, grain), a plain gain (too timid), a per-colour dark point (good photos
// turned green, e.g. the red dice).
import sharp from "sharp";

const CLIP = 0.005; // ignore the darkest/brightest 0.5% (specks, reflections) when picking the levels
const TARGET = 170; // median grey after the curve; the owner's edit landed at ~180
const MIN_GAMMA = 0.45; // strongest lift; keeps deep shadows from turning flat grey

// One lookup table per colour, from the raw RGB pixels. Pure, so it is testable without images.
export function curveFor(rgb: Uint8Array): Uint8Array[] | null {
  const n = rgb.length / 3;
  const hist = [0, 1, 2].map(() => new Uint32Array(256));
  for (let i = 0; i < rgb.length; i++) hist[i % 3][rgb[i]]++;
  const at = (h: Uint32Array, q: number) => {
    for (let v = 0, acc = 0; v < 256; v++) if ((acc += h[v]) >= n * q) return v;
    return 255;
  };
  const lo = Math.min(...hist.map((h) => at(h, CLIP)));
  const hi = hist.map((h) => Math.max(at(h, 1 - CLIP), lo + 1));
  const stretch = (c: number, v: number) => Math.min(1, Math.max(0, (v - lo) / (hi[c] - lo)));

  // median grey after the stretch, from a 256-bin histogram (no sort of 2M pixels)
  const grey = new Uint32Array(256);
  for (let i = 0; i < rgb.length; i += 3) grey[Math.round((255 * (stretch(0, rgb[i]) + stretch(1, rgb[i + 1]) + stretch(2, rgb[i + 2]))) / 3)]++;
  const median = Math.max(at(grey, 0.5), 1) / 255;
  const gamma = median >= TARGET / 255 ? 1 : Math.max(MIN_GAMMA, Math.log(TARGET / 255) / Math.log(median)); // never darkens

  if (gamma === 1 && lo <= 3 && hi.every((h) => h >= 252)) return null; // already fine: send it untouched
  return [0, 1, 2].map((c) => Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * stretch(c, v) ** gamma)));
}

// Small copy for the gallery card and the slideshow strip: a card is ~170 px wide on a phone, so the 1200 px
// photo (~200 KB) was 5-8x more than needed. 600 px covers a 2x screen; WebP at q70 is ~25-40 KB.
export const thumbKey = (file: string) => `thumbs/${file.replace(/\.jpg$/, ".webp")}`;
export const thumbnail = (jpeg: Buffer) => sharp(jpeg).rotate().resize({ width: 600, withoutEnlargement: true }).webp({ quality: 70 }).toBuffer();

export async function brightened(jpeg: Buffer): Promise<Buffer> {
  // rotate(): bake the EXIF orientation in, because the re-encoded file has no EXIF
  const { data, info } = await sharp(jpeg).rotate().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const lut = curveFor(data);
  if (!lut) return jpeg;
  for (let i = 0; i < data.length; i++) data[i] = lut[i % 3][data[i]];
  return sharp(data, { raw: info }).jpeg({ quality: 90 }).toBuffer();
}
