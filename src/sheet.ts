import sharp, { type OverlayOptions } from "sharp";
import type { Orientation } from "./types.ts";
import { UserError } from "./types.ts";

/** The longest side most Claude models accept before shrinking an image. */
export const WIDTH = 1568;
const PREVIEW_MAX_HEIGHT = 1176;
const GAP = 4;
const BACKGROUND = { r: 255, g: 255, b: 255 };

export const GRIDS: Record<Orientation, { columns: number; rows: number; tileHeight: number }> = {
  portrait: { columns: 8, rows: 3, tileHeight: 261 },
  landscape: { columns: 6, rows: 4, tileHeight: 196 },
  square: { columns: 8, rows: 4, tileHeight: 196 },
};

export interface Labelled {
  label: string;
  image: Buffer;
}

export interface Picture {
  data: Buffer;
  width: number;
  height: number;
}

/** How Claude counts the cost of an image. */
export const tokens = (p: { width: number; height: number }) => Math.ceil(p.width / 28) * Math.ceil(p.height / 28);

// 5 × 7 dots per character. Drawing the labels ourselves means they look the same
// on a computer with no fonts installed, and no outside text enters the picture.
const FONT: Record<string, string> = {
  "0": "01110 10001 10011 10101 11001 10001 01110", "1": "00100 01100 00100 00100 00100 00100 01110",
  "2": "01110 10001 00001 00110 01000 10000 11111", "3": "11110 00001 00001 01110 00001 00001 11110",
  "4": "00010 00110 01010 10010 11111 00010 00010", "5": "11111 10000 11110 00001 00001 10001 01110",
  "6": "00110 01000 10000 11110 10001 10001 01110", "7": "11111 00001 00010 00100 01000 01000 01000",
  "8": "01110 10001 10001 01110 10001 10001 01110", "9": "01110 10001 10001 01111 00001 00010 01100",
  A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01110 10001 10000 10000 10000 10001 01110", D: "11110 10001 10001 10001 10001 10001 11110",
  E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01110 10001 10000 10111 10001 10001 01110", H: "10001 10001 10001 11111 10001 10001 10001",
  J: "00111 00010 00010 00010 00010 10010 01100", K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111", M: "10001 11011 10101 10101 10001 10001 10001",
  N: "10001 11001 10101 10011 10001 10001 10001", P: "11110 10001 10001 11110 10000 10000 10000",
  Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100",
  U: "10001 10001 10001 10001 10001 10001 01110", V: "10001 10001 10001 10001 10001 01010 00100",
  W: "10001 10001 10001 10101 10101 11011 10001", X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111",
};

function drawLabel(label: string, dot = 3) {
  const padding = 2 * dot;
  const width = label.length * 6 * dot - dot + 2 * padding;
  const height = 7 * dot + 2 * padding;
  const pixels = Buffer.alloc(width * height * 3);
  [...label].forEach((character, index) => {
    (FONT[character] ?? "").split(" ").forEach((row, y) => {
      [...row].forEach((on, x) => {
        if (on !== "1") return;
        for (let dy = 0; dy < dot; dy++) {
          const start = ((padding + y * dot + dy) * width + padding + (index * 6 + x) * dot) * 3;
          pixels.fill(255, start, start + dot * 3);
        }
      });
    });
  });
  return { input: pixels, raw: { width, height, channels: 3 as const } };
}

/** Only ordinary photo formats reach the image library. */
function isPhoto(data: Buffer): boolean {
  return (
    data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP")
  );
}

function read(data: Buffer) {
  if (!isPhoto(data)) throw new UserError("Not a photo.");
  return sharp(data, { limitInputPixels: 60_000_000, failOn: "error" }).autoOrient().timeout({ seconds: 10 });
}

/** Cuts a photo to its place on the sheet. Throws if the photo is unusable. */
export async function makeTile(data: Buffer, orientation: Orientation): Promise<Buffer> {
  const { columns, tileHeight } = GRIDS[orientation];
  return read(data)
    .resize(Math.ceil(WIDTH / columns), tileHeight, { fit: "cover" })
    .flatten({ background: BACKGROUND })
    .jpeg({ quality: 90 })
    .toBuffer();
}

async function compose(width: number, height: number, parts: OverlayOptions[]): Promise<Picture> {
  const data = await sharp({ create: { width, height, channels: 3, background: BACKGROUND } })
    .composite(parts)
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return { data, width, height };
}

/** Tiles come from makeTile. */
export async function buildSheet(tiles: Labelled[], orientation: Orientation): Promise<Picture> {
  const { columns, tileHeight } = GRIDS[orientation];
  const rows = Math.ceil(tiles.length / columns);
  const parts: OverlayOptions[] = [];
  for (const [index, tile] of tiles.entries()) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const left = Math.round((column * WIDTH) / columns);
    const right = Math.round(((column + 1) * WIDTH) / columns);
    const top = row * tileHeight;
    const image = await sharp(tile.image)
      .resize(right - left - GAP, tileHeight - GAP, { fit: "cover" })
      .toBuffer();
    parts.push({ input: image, left: left + GAP / 2, top: top + GAP / 2 });
    parts.push({ ...drawLabel(tile.label), left: left + 6, top: top + 6 });
  }
  return compose(WIDTH, rows * tileHeight, parts);
}

/** Places whole photos side by side, as large as the space allows. */
export async function buildPreview(photos: Labelled[]): Promise<Picture> {
  const ready = await Promise.all(
    photos.map(async ({ label, image }) => {
      const { data, info } = await read(image)
        .resize(WIDTH, WIDTH, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: BACKGROUND })
        .jpeg({ quality: 92 })
        .toBuffer({ resolveWithObject: true });
      return { label, data, shape: Math.min(4, Math.max(0.25, info.width / info.height)) };
    }),
  );

  type Row = { items: typeof ready; height: number };
  let best: { rows: Row[]; smallest: number } | undefined;
  for (let count = 1; count <= ready.length; count++) {
    const perRow = Math.ceil(ready.length / count);
    const rows: Row[] = [];
    for (let i = 0; i < ready.length; i += perRow) {
      const items = ready.slice(i, i + perRow);
      const shapes = items.reduce((sum, item) => sum + item.shape, 0);
      rows.push({ items, height: (WIDTH - items.length * GAP) / shapes });
    }
    const total = rows.reduce((sum, row) => sum + row.height + GAP, 0);
    const scale = Math.min(1, PREVIEW_MAX_HEIGHT / total);
    for (const row of rows) row.height = Math.floor(row.height * scale - GAP);
    const smallest = Math.min(...rows.flatMap((row) => row.items.map((item) => row.height * row.height * item.shape)));
    if (!best || smallest > best.smallest) best = { rows, smallest };
  }

  const parts: OverlayOptions[] = [];
  let top = 0;
  let width = 0;
  for (const row of best!.rows) {
    let left = 0;
    for (const item of row.items) {
      const itemWidth = Math.max(1, Math.floor(row.height * item.shape));
      const image = await sharp(item.data).resize(itemWidth, row.height, { fit: "contain", background: BACKGROUND }).toBuffer();
      parts.push({ input: image, left, top });
      parts.push({ ...drawLabel(item.label, 4), left: left + 6, top: top + 6 });
      left += itemWidth + GAP;
    }
    width = Math.max(width, left - GAP);
    top += row.height + GAP;
  }
  return compose(Math.min(WIDTH, width), top - GAP, parts);
}
