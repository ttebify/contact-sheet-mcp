import assert from "node:assert/strict";
import { test } from "node:test";
import { connect, fakeFetch, json, openverseItem, openverseSite } from "./helpers.ts";

const themes = ["a", "b", "c", "d"];
const labels = (text: string) =>
  [...text.matchAll(/^([A-Z]+\d+) {2}Creator (\d+) /gm)].map((m) => [m[1]!, Number(m[2])] as const);

/** 20 different photos for each theme: a has 101 to 120, b has 201 to 220, and so on. */
async function setup() {
  const site = await openverseSite();
  const net = fakeFetch((url) =>
    url.pathname.endsWith("/images/")
      ? json({
          results: Array.from({ length: 20 }, (_, i) =>
            openverseItem((themes.indexOf(url.searchParams.get("q")!) + 1) * 100 + i + 1),
          ),
        })
      : site(url),
  );
  return {
    ...(await connect(net)),
    searches: () => net.calls.filter((c) => c.url.pathname.endsWith("/images/")).length,
  };
}

test("four themes fill two sheets, with 12 photos each", async () => {
  const { call } = await setup();
  const { text, images } = await call("find_photos", { queries: themes, orientation: "portrait" });
  assert.equal(images, 2);
  assert.equal(labels(text).length, 48);
  for (const i of [1, 2, 3, 4]) assert.equal(labels(text).filter(([, n]) => Math.floor(n / 100) === i).length, 12);
  assert.match(text, /^"a" \(8 more waiting\)$/m);
  assert.match(text, /^B24 {2}/m);
});

test("the agent can ask for one sheet or three", async () => {
  const { call } = await setup();
  assert.equal((await call("find_photos", { queries: themes, orientation: "portrait", sheets: 1 })).images, 1);
  assert.equal((await call("find_photos", { queries: themes, orientation: "portrait", sheets: 3 })).images, 3);
});

test("more_photos shows every remaining photo once, without searching again", async () => {
  const { call, searches } = await setup();
  const first = labels((await call("find_photos", { queries: themes, orientation: "portrait" })).text);
  const second = labels((await call("more_photos", { sheet: "a" })).text);
  const third = labels((await call("more_photos", { sheet: "C" })).text);
  const shown = [...first, ...second, ...third].map(([, n]) => n);
  assert.equal(shown.length, 80);
  assert.equal(new Set(shown).size, 80);
  assert.equal(searches(), 4);
  const end = await call("more_photos", { sheet: "A" });
  assert.equal(end.isError, false);
  assert.match(end.text, /everything these searches found/);
});

test("more_photos can stay on one theme, and its numbers work in get_photos", async () => {
  const { call } = await setup();
  await call("find_photos", { queries: themes, orientation: "portrait" });
  const more = labels((await call("more_photos", { sheet: "B", queries: ["C"] })).text);
  assert.equal(more.length, 8);
  assert.ok(more.every(([, n]) => Math.floor(n / 100) === 3));
  const [label, n] = more[4]!;
  assert.match(
    (await call("get_photos", { photos: [label] })).text,
    new RegExp(`Link: https://live\\.staticflickr\\.com/${n}\\.jpg`),
  );
});

test("asking for more at the same moment never shows a photo twice", async () => {
  const { call } = await setup();
  await call("find_photos", { queries: themes, orientation: "portrait", sheets: 1 });
  const replies = await Promise.all([1, 2, 3].map(() => call("more_photos", { sheet: "A" })));
  const shown = replies.flatMap((r) => labels(r.text));
  assert.equal(new Set(shown.map(([, n]) => n)).size, 56);
  assert.equal(new Set(shown.map(([l]) => l)).size, 56);
});

test("wrong sheets and themes are explained", async () => {
  const { call, client } = await setup();
  assert.match((await call("more_photos", { sheet: "Q" })).text, /no sheet Q/);
  await call("find_photos", { queries: ["a"], orientation: "portrait" });
  assert.match((await call("more_photos", { sheet: "A", queries: ["zzz"] })).text, /Search phrases on that sheet: "a"/);
  for (const args of [
    {},
    { sheet: "A1" },
    { sheet: "__proto__" },
    { sheet: "A", sheets: 9 },
    { sheet: "A", sheets: 0 },
    { sheet: "A", queries: [] },
  ]) {
    const result = await client.callTool({ name: "more_photos", arguments: args }).catch(() => ({ isError: true }));
    assert.equal(result.isError, true, JSON.stringify(args));
  }
});
