import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { test } from "node:test";
import { connect, fakeFetch, json, openverseItem, openverseSite, photo, tempDir } from "./helpers.ts";

const find = { queries: ["iced coffee", "gym"], orientation: "portrait" };
const isSearch = (path: string) => path.endsWith("/images/") || path === "/api/" || path === "/search/photos";

test("find_photos returns a sheet and one line per photo, grouped by theme", async () => {
  const site = await openverseSite();
  const { call } = await connect(
    fakeFetch((url) => {
      const base = url.searchParams.get("q") === "gym" ? 100 : 1;
      return isSearch(url.pathname)
        ? json({ results: Array.from({ length: 20 }, (_, i) => openverseItem(base + i)) })
        : site(url);
    }),
  );
  const result = await call("find_photos", find);
  assert.equal(result.isError, false);
  assert.ok(result.image);
  assert.equal(result.text.match(/^A\d+ /gm)?.length, 24);
  assert.match(
    result.text,
    /^"iced coffee" \(8 more waiting\)\nA1 {2}Creator 1 \| Openverse\/flickr \| 800×1200 \| CC BY 2\.0: credit required$/m,
  );
  assert.match(result.text, /"gym" \(8 more waiting\)\nA13 {2}Creator 100 /);
});

test("get_photos returns link, credit and licence, matching the number on the sheet", async () => {
  const { call } = await connect(fakeFetch(await openverseSite()));
  await call("find_photos", { ...find, queries: ["coffee"] });
  const result = await call("get_photos", { photos: ["a7", "A7", "A3"] });
  assert.ok(result.image);
  assert.equal(result.text.match(/^Link: /gm)?.length, 2);
  assert.match(
    result.text,
    /A7 .*\nLink: https:\/\/live\.staticflickr\.com\/7\.jpg\nPage: https:\/\/www\.flickr\.com\/photos\/x\/7\n/,
  );
  assert.match(result.text, /Credit: "Photo 7" by Creator 7, CC BY 2\.0/);
  assert.match(result.text, /You must: Credit the creator/);
});

test("sheets get their own letters, and old numbers keep working", async () => {
  const { call } = await connect(fakeFetch(await openverseSite()));
  await call("find_photos", { ...find, queries: ["one"] });
  assert.match((await call("find_photos", { ...find, queries: ["two"] })).text, /^B1 /m);
  assert.equal((await call("get_photos", { photos: ["A1", "B1"] })).isError, false);
});

test("licences are all shown by default, and narrowed on request", async () => {
  const items = ["by", "by-nc", "by-nd", "by-sa", "cc0", "pdm", "by-nc-nd", "sampling+"].map((license, i) =>
    openverseItem(i + 1, { license }),
  );
  const { call, client } = await connect(fakeFetch(await openverseSite(items)));
  const count = async (usage?: string) =>
    (await call("find_photos", { queries: ["x"], orientation: "portrait", ...(usage && { usage }) })).text.match(
      /^[A-Z]\d+ /gm,
    )?.length;
  assert.equal(await count(), 8);
  assert.equal(await count("commercial"), 5);
  assert.equal(await count("commercial_and_edit"), 4);
  await client.close();
});

test("photos keep the order the site gave them", async () => {
  const items = Array.from({ length: 20 }, (_, i) =>
    openverseItem(i + 1, { creator: i < 10 ? `Same ${i + 1}` : `Other ${i + 1}`, title: "logo dark blurry" }),
  );
  const { call } = await connect(fakeFetch(await openverseSite(items)));
  const { text } = await call("find_photos", { queries: ["x"], orientation: "portrait" });
  assert.deepEqual(
    [...text.matchAll(/^A\d+ {2}\w+ (\d+) \|/gm)].map((m) => Number(m[1])),
    items.map((_, i) => i + 1),
  );
});

test("the tools say what they do, not what a good photo is", async () => {
  const { client } = await connect(fakeFetch(() => undefined));
  const words = JSON.stringify([client.getInstructions(), (await client.listTools()).tools]);
  assert.doesNotMatch(
    words,
    /reject|avoid|prefer(?!ence)|\b(logo|watermark|dark|blurry|clutter|staged|dated|good enough|best|beautiful|high.quality|shortlist)/i,
  );
  assert.match(words, /no preference/);
  assert.match(words, /Adult-content filters are on for every site except Pexels/);
});

test("photos that fail to load are replaced", async () => {
  const site = await openverseSite(Array.from({ length: 40 }, (_, i) => openverseItem(i + 1)));
  const { call } = await connect(
    fakeFetch((url) =>
      /00000000000[1-5]\/thumb/.test(url.pathname) ? new Response("gone", { status: 404 }) : site(url),
    ),
  );
  const { text } = await call("find_photos", { queries: ["x"], orientation: "portrait" });
  assert.equal(text.match(/^A\d+ /gm)?.length, 24);
  assert.doesNotMatch(text, /Creator 3 /);
});

test("no results and a reached limit are explained", async () => {
  const empty = await connect(fakeFetch(await openverseSite([])));
  const none = await empty.call("find_photos", find);
  assert.equal(none.isError, false);
  assert.match(none.text, /No photos found/);
  const limited = await connect(fakeFetch(() => new Response("", { status: 429 })));
  const limit = await limited.call("find_photos", find);
  assert.equal(limit.isError, true);
  assert.match(limit.text, /limit of 10 searches a day/);
});

test("the same search again makes no new search request, even after a restart", async () => {
  const cacheDir = await tempDir();
  const site = fakeFetch(await openverseSite());
  const searches = () => site.calls.filter((c) => isSearch(c.url.pathname)).length;
  const first = await connect({ ...site, cacheDir });
  await Promise.all([first.call("find_photos", find), first.call("find_photos", find)]);
  assert.equal(searches(), 2);
  const second = await connect({ ...site, cacheDir });
  await second.call("find_photos", find);
  assert.equal(searches(), 2);
  assert.equal((await readdir(cacheDir)).length, 2);
});

const pixabayHit = (n: number, extra: object = {}) => ({
  id: n,
  pageURL: `https://pixabay.com/photos/x-${n}/`,
  user: `Pix ${n}`,
  user_id: n,
  imageWidth: 4000,
  imageHeight: 6000,
  webformatURL: `https://pixabay.com/get/a${n}_640.jpg`,
  largeImageURL: `https://pixabay.com/get/b${n}_1280.jpg`,
  ...extra,
});
const unsplashHit = (id: string) => ({
  id,
  width: 4000,
  height: 6000,
  urls: { raw: `https://images.unsplash.com/photo-${id}?ixid=abc&ixlib=rb-4` },
  links: {
    html: `https://unsplash.com/photos/${id}`,
    download_location: `https://api.unsplash.com/photos/${id}/download?ixid=abc`,
  },
  user: { name: `Uns ${id}`, username: `user_${id}` },
});

async function threeSites(overrides: (url: URL) => Response | undefined = () => undefined) {
  const image = new Uint8Array(await photo());
  const openverse = await openverseSite();
  return fakeFetch((url) => {
    const special = overrides(url);
    if (special) return special;
    if (url.hostname === "pixabay.com")
      return url.pathname === "/api/"
        ? json({ hits: Array.from({ length: 30 }, (_, i) => pixabayHit(i + 1)) })
        : new Response(image);
    if (url.hostname === "api.unsplash.com")
      return url.pathname === "/search/photos"
        ? json({ results: Array.from({ length: 30 }, (_, i) => unsplashHit(`u${i + 1}`)) })
        : json({ url: "x" });
    if (url.hostname === "images.unsplash.com") return new Response(image);
    return openverse(url);
  });
}
const keys = { PIXABAY_API_KEY: "PIXKEY123", UNSPLASH_ACCESS_KEY: "UNSKEY456" };

test("one sheet can mix every source", async () => {
  const site = await threeSites();
  const { call } = await connect({ ...site, env: keys });
  const { text } = await call("find_photos", {
    queries: ["x"],
    orientation: "portrait",
    sources: ["pixabay", "unsplash", "openverse"],
  });
  assert.match(text, /A1 {2}Pix 1 \| Pixabay \| 853×1280 \| Pixabay Content License/);
  assert.match(text, /A2 {2}Uns u1 \| Unsplash \| 1600×2400 \| Unsplash License/);
  assert.match(text, /A3 {2}Creator 1 \| Openverse/);
  const pixabay = site.calls.find((c) => c.url.pathname === "/api/")!.url.searchParams;
  assert.deepEqual([pixabay.get("safesearch"), pixabay.get("orientation")], ["true", "vertical"]);
  assert.ok(site.calls.some((c) => c.url.pathname === "/get/a1_340.jpg"));
});

const told = (site: Awaited<ReturnType<typeof threeSites>>) =>
  site.calls.filter((c) => c.url.pathname.endsWith("/download"));

test("looking closer at Unsplash photos doesn't report them as used", async () => {
  const site = await threeSites();
  const { call } = await connect({ ...site, env: keys });
  await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["unsplash"] });
  const { text } = await call("get_photos", { photos: ["A1", "A2", "A3", "A4", "A5", "A6"] });
  assert.equal(told(site).length, 0);
  assert.match(text, /Link: https:\/\/images\.unsplash\.com\/photo-u1\?ixid=abc&ixlib=rb-4&w=1600/);
  assert.match(text, /utm_source=contact_sheet_mcp&utm_medium=referral/);
  assert.match(text, /^Note: .*photo_used/m);
});

test("Unsplash is told once when a photo is used, at the exact address it gave", async () => {
  const site = await threeSites();
  const { call } = await connect({ ...site, env: keys });
  await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["unsplash", "pixabay"] });
  const labels = (await call("more_photos", { sheet: "A" })).text;
  assert.match(labels, /^B1 {2}/m);
  // Pixabay comes first, so A2 is Unsplash's first photo.
  const first = await call("photo_used", { photos: ["A2"] });
  assert.equal(first.isError, false);
  assert.match(first.text, /Unsplash was told that A2 was used/);
  await call("photo_used", { photos: ["a2", "A2"] });
  assert.deepEqual(
    told(site).map((c) => c.url.href),
    ["https://api.unsplash.com/photos/u1/download?ixid=abc"],
  );
  assert.equal(told(site)[0]!.headers.get("authorization"), "Client-ID UNSKEY456");
  assert.match((await call("photo_used", { photos: ["A1"] })).text, /A1 doesn't need reporting/);
  assert.equal(told(site).length, 1);
  assert.equal((await call("photo_used", { photos: ["Q9"] })).isError, true);
});

test("a use that couldn't be reported is said, and can be tried again", async () => {
  let down = true;
  const site = await threeSites((url) =>
    down && url.pathname.endsWith("/download") ? new Response("", { status: 503 }) : undefined,
  );
  const { call } = await connect({ ...site, env: keys });
  await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["unsplash"] });
  const failed = await call("photo_used", { photos: ["A1"] });
  assert.equal(failed.isError, true);
  assert.match(failed.text, /couldn't be told that A1 was used/);
  down = false;
  assert.equal((await call("photo_used", { photos: ["A1"] })).isError, false);
  assert.equal(told(site).length, 2);
});

test("photo_used is only offered when Unsplash is set up", async () => {
  const names = async (env: Record<string, string>) =>
    (await (await connect({ ...(await threeSites()), env })).client.listTools()).tools.map((t) => t.name);
  assert.deepEqual(await names({}), ["find_photos", "more_photos", "get_photos"]);
  assert.deepEqual(await names(keys), ["find_photos", "more_photos", "get_photos", "photo_used"]);
});

test("Openverse steps back when another source has a key, unless it's asked for", async () => {
  const site = await threeSites();
  const { call, client } = await connect({ ...site, env: { PIXABAY_API_KEY: "PIXKEY123" } });
  const usedOpenverse = () => site.calls.some((c) => c.url.hostname === "api.openverse.org");
  await call("find_photos", { queries: ["x"], orientation: "portrait" });
  assert.equal(usedOpenverse(), false);
  assert.match((await client.listTools()).tools[0]!.description!, /only if you name it/);
  await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["openverse"] });
  assert.equal(usedOpenverse(), true);
});

test("when the other sources find nothing, the agent hears about Openverse", async () => {
  const { call } = await connect({ ...fakeFetch(() => json({ hits: [] })), env: { PIXABAY_API_KEY: "PIXKEY123" } });
  assert.match(
    (await call("find_photos", { queries: ["x"], orientation: "portrait" })).text,
    /No photos found[\s\S]*sources to \["openverse"\]/,
  );
});

test("a wrong key is named, and the other sources still answer", async () => {
  const site = await threeSites((url) =>
    url.pathname === "/api/"
      ? new Response("[ERROR 400] Invalid or missing API key", { status: 400 })
      : url.pathname === "/search/photos"
        ? json({ errors: ["OAuth error"] }, { status: 401 })
        : undefined,
  );
  const { call } = await connect({ ...site, env: keys });
  const { text, isError } = await call("find_photos", {
    queries: ["x"],
    orientation: "portrait",
    sources: ["pixabay", "unsplash", "openverse"],
  });
  assert.equal(isError, false);
  assert.match(text, /key in PIXABAY_API_KEY/);
  assert.match(text, /key in UNSPLASH_ACCESS_KEY/);
  assert.match(text, /A1 {2}Creator 1/);
});

test("an Openverse account is used when set", async () => {
  const site = await openverseSite();
  const net = fakeFetch((url) =>
    url.pathname === "/v1/auth_tokens/token/" ? json({ access_token: "TOK", expires_in: 36000 }) : site(url),
  );
  const { call } = await connect({ ...net, env: { OPENVERSE_CLIENT_ID: "id", OPENVERSE_CLIENT_SECRET: "secret" } });
  assert.equal((await call("find_photos", find)).isError, false);
  assert.equal(net.calls.find((c) => isSearch(c.url.pathname))!.headers.get("authorization"), "Bearer TOK");
});

test("Pexels photos come with credit, and its key stays with its API", async () => {
  const image = new Uint8Array(await photo());
  const src = (n: number, extra = "") => `https://images.pexels.com/photos/${n}/x.jpeg${extra}`;
  const item = (n: number, original = src(n)) => ({
    id: n,
    width: 4000,
    height: 6000,
    url: `https://www.pexels.com/photo/${n}/`,
    photographer: `Pex ${n}`,
    photographer_url: `https://www.pexels.com/@${n}`,
    src: { original, large2x: src(n, "?w=940&dpr=2"), medium: src(n, "?h=350") },
  });
  const net = fakeFetch((url) =>
    url.hostname === "api.pexels.com"
      ? json({ photos: [item(1), item(2, "https://evil.com/x.jpeg")] })
      : url.hostname === "images.pexels.com"
        ? new Response(image)
        : undefined,
  );
  const { call } = await connect({ ...net, env: { PEXELS_API_KEY: "PEXSECRET1" } });
  const sheet = await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["pexels"] });
  assert.match(sheet.text, /A1 {2}Pex 1 \| Pexels \| 4000×6000 \| Pexels License/);
  assert.doesNotMatch(sheet.text, /Pex 2/);
  assert.match(
    (await call("get_photos", { photos: ["A1"] })).text,
    /Credit: Photo by Pex 1 on Pexels, https:\/\/www\.pexels\.com\/photo\/1\//,
  );
  for (const c of net.calls)
    assert.equal(c.headers.get("authorization"), c.url.hostname === "api.pexels.com" ? "PEXSECRET1" : null);
});

test("a wrong Pexels key is named", async () => {
  const { call } = await connect({
    ...fakeFetch(() => new Response("", { status: 401 })),
    env: { PEXELS_API_KEY: "PEXSECRET1" },
  });
  const { text } = await call("find_photos", { queries: ["x"], orientation: "portrait", sources: ["pexels"] });
  assert.match(text, /key in PEXELS_API_KEY/);
});
