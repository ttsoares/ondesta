import os from "node:os";
import path from "node:path";

export const PHOTOS_DIR = path.join(process.env.DATA_DIR || path.join(os.homedir(), "OndEsta-data"), "photos");

// <itemId>-<n>.jpg; anything else (e.g. "../x") is never read or written
export const PHOTO_FILE = /^[0-9a-f]{24}-[0-2]\.jpg$/;
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // the phone sends ≤1600 px JPEG, well under this

export const photoName = (itemId: string, n: number) => `${itemId}-${n}.jpg`;

export function isJpeg(bytes: Uint8Array) {
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
