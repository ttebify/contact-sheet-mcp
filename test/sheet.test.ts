import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { buildPreview, buildSheet, GRIDS, makeTile } from "../src/sheet.ts";
import type { Orientation } from "../src/types.ts";
import { photo } from "./helpers.ts";

/** How Claude counts the cost of an image. */
const tokens = (p: { width: number; height: number }) => Math.ceil(p.width / 28) * Math.ceil(p.height / 28);

for (const orientation of ["portrait", "landscape", "square"] as Orientation[]) {
  test(`a full ${orientation} sheet is 1568 px wide and at most 1568 tokens`, async () => {
    const { columns, rows } = GRIDS[orientation];
    const tile = await makeTile(await photo(), orientation);
    const sheet = await buildSheet(
      Array.from({ length: columns * rows }, (_, i) => ({ label: `A${i + 1}`, image: tile })),
      orientation,
    );
    const info = await sharp(sheet.data).metadata();
    assert.deepEqual([info.width, info.height], [sheet.width, sheet.height]);
    assert.equal(sheet.width, 1568);
    assert.ok(tokens(sheet) <= 1568, `${tokens(sheet)} tokens`);
  });
}

test("a short sheet doesn't pay for empty rows", async () => {
  const tile = await makeTile(await photo(), "portrait");
  const sheet = await buildSheet([{ label: "A1", image: tile }], "portrait");
  assert.equal(sheet.height, 261);
});

test("photos land in their own places", async () => {
  const colors = ["#ff0000", "#00ff00", "#0000ff"];
  const tiles = await Promise.all(
    colors.map(async (c, i) => ({ label: `A${i + 1}`, image: await makeTile(await photo(300, 400, c), "portrait") })),
  );
  const sheet = await buildSheet(tiles, "portrait");
  for (const i of [0, 1, 2]) {
    const { data } = await sharp(sheet.data)
      .extract({ left: i * 196 + 98, top: 200, width: 1, height: 1 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.equal([...data].indexOf(Math.max(...data)), i);
  }
});

test("previews are whole, and stay within size for any mix of shapes", async () => {
  const shapes = [
    [400, 600],
    [600, 400],
    [5000, 100],
    [100, 5000],
    [1, 1],
    [500, 500],
  ] as const;
  for (let count = 1; count <= 6; count++) {
    const items = await Promise.all(
      shapes.slice(0, count).map(async ([w, h], i) => ({ label: `A${i + 1}`, image: await photo(w, h) })),
    );
    const picture = await buildPreview(items);
    assert.ok(picture.width <= 1568 && picture.height <= 1176, `${count}: ${picture.width}×${picture.height}`);
  }
});
