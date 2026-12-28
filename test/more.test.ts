import assert from "node:assert/strict";
import { test } from "node:test";
import { connect, fakeFetch, json, openverseItem, openverseSite, photo } from "./helpers.ts";

const themes = ["a", "b", "c", "d"];
const labels = (text: string) => [...text.matchAll(/^([A-Z]+\d+)  Creator (\d+) /gm)].map((m) => [m[1]!, Number(m[2])] as const);

/** 20 different photos for each theme: a has 101 to 120, b has 201 to 220, and so on. */
async function setup() {
  const site = await openverseSite();
  const net = fakeFetch((url) =>
    url.pathname.endsWith("/images/")
      ? json({ results: Array.from({ length: 20 }, (_, i) => openverseItem((themes.indexOf(url.searchParams.get("q")!) + 1) * 100 + i + 1)) })
      : site(url));
  return { ...(await connect(net)), searches: () => net.calls.filter((c) => c.url.pathname.endsWith("/images/")).length };
}

test("four themes fill two sheets, with 12 photos each", async () => {
  const { call } = await setup();
  const { text, images } = await call("find_photos", { queries: themes, orientation: "portrait" });
  assert.equal(images, 2);
  assert.equal(labels(text).length, 48);
  for (const i of [1, 2, 3, 4]) assert.equal(labels(text).filter(([, n]) => Math.floor(n / 100) === i).length, 12);
  assert.match(text, /^"a" \(8 more waiting\)$/m);
  assert.match(text, /^B24  /m);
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
  const more = labels((await call("more_photos", { sheet: "B", themes: ["C"] })).text);
  assert.equal(more.length, 8);
  assert.ok(more.every(([, n]) => Math.floor(n / 100) === 3));
  const [label, n] = more[4]!;
  assert.match((await call("get_photos", { photos: [label] })).text, new RegExp(`Link: https://live\\.staticflickr\\.com/${n}\\.jpg`));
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
  assert.match((await call("more_photos", { sheet: "A", themes: ["zzz"] })).text, /Themes on that sheet: "a"/);
  for (const args of [{}, { sheet: "A1" }, { sheet: "__proto__" }, { sheet: "A", sheets: 9 }, { sheet: "A", sheets: 0 }, { sheet: "A", themes: [] }]) {
    const result = await client.callTool({ name: "more_photos", arguments: args }).catch(() => ({ isError: true }));
    assert.equal(result.isError, true, JSON.stringify(args));
  }
});

test("Pexels photos come with credit, and its key stays with its API", async () => {
  const image = new Uint8Array(await photo());
  const src = (n: number, extra = "") => `https://images.pexels.com/photos/${n}/x.jpeg${extra}`;
  const item = (n: number, original = src(n)) => ({
    id: n, width: 4000, height: 6000, url: `https://www.pexels.com/photo/${n}/`, photographer: `Pex ${n}`, photographer_url: `https://www.pexels.com/@${n}`,
    src: { original, large2x: src(n, "?w=940&dpr=2"), medium: src(n, "?h=350") },
  });
  const net = fakeFetch((url) =>
    url.hostname === "api.pexels.com" ? json({ photos: [item(1), item(2, "https://evil.com/x.jpeg")] }) : url.hostname === "images.pexels.com" ? new Response(image) : undefined);
  const { call } = await connect({ ...net, env: { PEXELS_API_KEY: "PEXSECRET1" } });
  const sheet = await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["pexels"] });
  assert.match(sheet.text, /A1  Pex 1 \| Pexels \| 4000×6000 \| Pexels License/);
  assert.doesNotMatch(sheet.text, /Pex 2/);
  assert.match((await call("get_photos", { photos: ["A1"] })).text, /Credit: Photo by Pex 1 on Pexels, https:\/\/www\.pexels\.com\/photo\/1\//);
  for (const c of net.calls) assert.equal(c.headers.get("authorization"), c.url.hostname === "api.pexels.com" ? "PEXSECRET1" : null);
});

test("a wrong Pexels key is named", async () => {
  const { call } = await connect({ ...fakeFetch(() => new Response("", { status: 401 })), env: { PEXELS_API_KEY: "PEXSECRET1" } });
  const { text } = await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["pexels"] });
  assert.match(text, /key in PEXELS_API_KEY/);
});
