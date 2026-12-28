import sharp, { type OverlayOptions } from "sharp";
import { drawLabel } from "./label.ts";
import { type Orientation, UserError } from "./types.ts";

/** The longest side most Claude models accept before shrinking an image. */
const WIDTH = 1568;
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

interface Picture {
  data: Buffer;
  width: number;
  height: number;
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
      const image = await sharp(item.data)
        .resize(itemWidth, row.height, { fit: "contain", background: BACKGROUND })
        .toBuffer();
      parts.push({ input: image, left, top });
      parts.push({ ...drawLabel(item.label, 4), left: left + 6, top: top + 6 });
      left += itemWidth + GAP;
    }
    width = Math.max(width, left - GAP);
    top += row.height + GAP;
  }
  return compose(Math.min(WIDTH, width), top - GAP, parts);
}
